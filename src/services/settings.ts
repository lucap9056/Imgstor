import type { Drive } from "services/google";
import EventDispatcher from "structs/event-dispatcher";

export interface HostingServicesConfig {
  version: number;
  local: {
    isEnabled: boolean;
  };
  importExternal: {
    isEnabled: boolean;
  };
  imgur: {
    isEnabled: boolean;
    clientId: string;
  };
  catbox: {
    isEnabled: boolean;
    proxy: string;
    userhash: string;
    separatePreviewUpload: boolean;
  };
  smms: {
    isEnabled: boolean;
    proxy: string;
    token: string;
    separatePreviewUpload: boolean;
  };
}

export interface ImgstorConfig {
  fileId: string;
  version: number;
  database: {
    version: number;
  };
  hostingServices: HostingServicesConfig;
}

enum ConfigFile {
  name = ".config.json",
  type = "application/json",
}

type SettingsEventDefinitions = {
  DisplayChanged: { display: boolean };
  StatusChanged: boolean;
  ConfigChanged: { config: ImgstorConfig };
};
export type SettingsEvent<T extends keyof SettingsEventDefinitions> =
  CustomEvent<SettingsEventDefinitions[T]>;

export default class Settings extends EventDispatcher<SettingsEventDefinitions> {
  public static readonly FileName: string = ConfigFile.name;
  public static readonly VERSION = 1;
  public static readonly DATABASE_VERSION = 1;
  public static readonly HOSTING_SERVICE_VERSION = 1;

  public static readonly DefaultConfig: ImgstorConfig = {
    fileId: "",
    version: Settings.VERSION,
    database: {
      version: Settings.DATABASE_VERSION,
    },
    hostingServices: {
      version: Settings.HOSTING_SERVICE_VERSION,
      local: {
        isEnabled: false,
      },
      importExternal: {
        isEnabled: true,
      },
      imgur: {
        isEnabled: false,
        clientId: "",
      },
      catbox: {
        isEnabled: false,
        proxy: "",
        userhash: "",
        separatePreviewUpload: true,
      },
      smms: {
        isEnabled: false,
        proxy: "",
        token: "",
        separatePreviewUpload: true,
      },
    },
  };

  private static WithDefaults(config: ImgstorConfig): ImgstorConfig {
    const { DefaultConfig } = Settings;
    const defaults = DefaultConfig.hostingServices;
    const hostingServices: Partial<HostingServicesConfig> =
      config.hostingServices ?? {};

    return {
      ...DefaultConfig,
      ...config,
      database: { ...DefaultConfig.database, ...config.database },
      hostingServices: {
        ...defaults,
        ...hostingServices,
        local: { ...defaults.local, ...hostingServices.local },
        importExternal: {
          ...defaults.importExternal,
          ...hostingServices.importExternal,
        },
        imgur: { ...defaults.imgur, ...hostingServices.imgur },
        catbox: { ...defaults.catbox, ...hostingServices.catbox },
        smms: { ...defaults.smms, ...hostingServices.smms },
      },
    };
  }

  public static new = (drive: Drive): Promise<Settings> =>
    new Promise((resolve, reject) => {
      drive
        .searchRootFiles(ConfigFile.name)
        .then(({ files }) => {
          if (!files) {
            return reject(new Error());
          }

          if (files.length !== 0) {
            const fileId = files[0].id;

            if (!fileId) {
              return reject(new Error());
            }

            drive
              .readFile(fileId)
              .then((res) => {
                if (res === "") {
                  return { ...Settings.DefaultConfig };
                }

                return JSON.parse(res);
              })
              .then((config: ImgstorConfig) => {
                config.fileId = fileId;

                const settings = new Settings(
                  Settings.WithDefaults(config),
                  drive,
                );
                resolve(settings);
              })
              .catch(reject);
          } else {
            const settings = new Settings(Settings.DefaultConfig, drive);
            resolve(settings);
          }
        })
        .catch(reject);
    });

  private imgstorConfig: ImgstorConfig;
  private googleDrive: Drive;

  constructor(imgstorConfig: ImgstorConfig, googleDrive: Drive) {
    super();
    this.imgstorConfig = imgstorConfig;
    this.googleDrive = googleDrive;
  }

  public async saveConfig(config: ImgstorConfig): Promise<ImgstorConfig> {
    const { googleDrive, imgstorConfig } = this;

    const version = Date.now();

    let fileId = imgstorConfig.fileId;
    if (fileId === "") {
      const res = await googleDrive.createFile(
        ConfigFile.name,
        ConfigFile.type,
      );
      if (!res.id) {
        throw new Error();
      }
      fileId = res.id;
    }

    const updatedConfig = { ...config, fileId, version };

    const updatedConfigString = JSON.stringify(updatedConfig);

    const updatedConfigBlob = new Blob([updatedConfigString], {
      type: ConfigFile.type,
    });
    const file = new File([updatedConfigBlob], ConfigFile.name, {
      type: ConfigFile.type,
    });

    await googleDrive.writeFile(updatedConfig.fileId, file);

    this.imgstorConfig = updatedConfig;
    this.emit("ConfigChanged", { config: updatedConfig });

    return updatedConfig;
  }

  public get config(): ImgstorConfig {
    return { ...this.imgstorConfig };
  }

  public display(display: boolean) {
    this.emit("DisplayChanged", { display });
  }
}
