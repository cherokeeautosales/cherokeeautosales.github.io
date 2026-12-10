import React, { createContext, useContext, useMemo, type FC, type ReactNode } from "react";
import { initializeApp, getApps, getApp, type FirebaseApp, type FirebaseOptions } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

interface FirebaseContextProps {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: any;
}

interface FirebaseProviderProps {
  config: FirebaseOptions;
  children: ReactNode;
}

const FirebaseContext = createContext<FirebaseContextProps | undefined>(undefined);

const FirebaseProvider: FC<FirebaseProviderProps> = ({ config, children }) => {
  const value = useMemo<FirebaseContextProps>(() => {
    const app = getApps().length ? getApp() : initializeApp(config);
    const auth = getAuth(app);
    const db = getFirestore(app);
    const storage = getStorage(app);
    return { app, auth, db, storage };
  }, [config]);

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
};

export const useFirebase = () => {
  const context = useContext(FirebaseContext);
  if (!context) {
    throw new Error("useFirebase must be used within a FirebaseProvider");
  }
  return context;
};

export default FirebaseProvider;
