
// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getAuth, Auth } from "firebase/auth";
import { getDatabase, Database } from "firebase/database"; // Changed from firestore to database
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCEx-ov-2o7qcc6w1zDjGTVqKQ_-PalMT0",
  authDomain: "iyf-jaipur-databse.firebaseapp.com",
  databaseURL: "https://iyf-jaipur-databse-default-rtdb.firebaseio.com",
  projectId: "iyf-jaipur-databse",
  storageBucket: "iyf-jaipur-databse.firebasestorage.app",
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
const db: Database = getDatabase(app); // Changed from getFirestore to getDatabase

export { app, auth, db };
