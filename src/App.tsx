import { useConfirm } from "global-components/confirm-dialog";
import Loader, { useLoader } from "global-components/loader";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { HashRouter, Route, Routes } from "react-router-dom";
import { Toaster, toast } from "sonner";
import "./i18n";

import Images from "components/images";
import Settings from "components/settings";
import SideOptions from "components/side-options";
import SignIn from "components/sign-in";
import TagsSelector from "components/tags-selector";
import Uploader from "components/uploader";
import MainView from "components/viewer";
import RoutePaths from "route-paths/index";
import Google from "services/google";
import Imgstor, { ImgstorProvider } from "services/imgstor";
import { DatabaseOpenError, type DatabaseRecovery } from "services/imgstor-db";

function App() {
  const loader = useLoader();
  const confirm = useConfirm();
  const { t } = useTranslation();
  const [imgstor, SetImgstor] = useState<Imgstor>();

  useEffect(() => {
    if (!imgstor) return;

    const handleSignedOut = () => {
      toast.error(t("google.session-expired"));
      SetImgstor(undefined);
    };

    imgstor.on("SignedOut", handleSignedOut);
    return () => imgstor.off("SignedOut", handleSignedOut);
  }, [imgstor, t]);

  useEffect(() => {
    if (!imgstor) return;

    const { db } = imgstor;

    const handleSaveFailed = () => {
      toast.error(t("error.auto-save"), {
        id: "auto-save-failed",
        action: {
          label: t("error.retry"),
          onClick: () => db.Save().catch(console.error),
        },
        duration: Number.POSITIVE_INFINITY,
      });
    };

    const handleSaved = () => {
      toast.dismiss("auto-save-failed");
    };

    db.on("ErrorOccurred", handleSaveFailed);
    db.on("Saved", handleSaved);
    return () => {
      db.off("ErrorOccurred", handleSaveFailed);
      db.off("Saved", handleSaved);
    };
  }, [imgstor, t]);

  const SelectDatabaseRecovery = () =>
    new Promise<DatabaseRecovery>((resolve) => {
      confirm({
        description: t("error.database-recovery.description"),
        buttons: [
          {
            label: t("error.database-recovery.keep"),
            onClick: () => resolve("keep"),
          },
          {
            label: t("error.database-recovery.overwrite"),
            variant: "danger",
            onClick: () => resolve("overwrite"),
          },
          {
            label: t("error.database-recovery.backup"),
            variant: "primary",
            onClick: () => resolve("backup"),
          },
        ],
        onDismiss: () => resolve("keep"),
      });
    });

  const HandleSignIn = async () => {
    const loading = loader.append();

    try {
      const google = await Google.signIn(Imgstor.RootFileNames);
      SetImgstor(await Imgstor.New(google, SelectDatabaseRecovery));
    } catch (err) {
      toast.error(
        err instanceof DatabaseOpenError
          ? t("error.database-open")
          : t("google.signin.failed"),
      );
      console.error(err);
    }

    loading.remove();
  };

  return (
    <>
      {imgstor ? (
        <ImgstorProvider value={imgstor}>
          <HashRouter>
            <Images />
            <SideOptions />
            <Routes>
              <Route path={RoutePaths.UPLOAD} element={<Uploader />} />
              <Route
                path={`${RoutePaths.FOCUS_VIEW}/:imageId`}
                element={<MainView />}
              />
              <Route path={`${RoutePaths.SETTINGS}/*`} element={<Settings />} />
              <Route index element={null} />
            </Routes>
          </HashRouter>

          <TagsSelector />
        </ImgstorProvider>
      ) : (
        <SignIn onSignIn={HandleSignIn} />
      )}

      <Loader.Component />
      <Toaster />
    </>
  );
}

export default App;
