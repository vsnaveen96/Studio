
// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getDatabase, type Database } from "firebase/database";
import { getFirestore, type Firestore } from "firebase/firestore"; // Added Firestore
import { getStorage, type FirebaseStorage } from "firebase/storage"; // Added Storage

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCEx-ov-2o7qcc6w1zDjGTVqKQ_-PalMT0",
  authDomain: "iyf-jaipur-databse.firebaseapp.com",
  databaseURL: "https://iyf-jaipur-databse-default-rtdb.firebaseio.com",
  projectId: "iyf-jaipur-databse",
  storageBucket: "iyf-jaipur-databse.appspot.com", // Corrected storageBucket format
  messagingSenderId: "433293052152",
  appId: "1:433293052152:web:b333aa2467c7a9a3e1d30d"
};

let app: FirebaseApp;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}

const auth: Auth = getAuth(app);
const db: Database = getDatabase(app); // Realtime Database
const firestoreDB: Firestore = getFirestore(app); // Cloud Firestore
const storage: FirebaseStorage = getStorage(app); // Firebase Storage

export { app, auth, db, firestoreDB, storage };
