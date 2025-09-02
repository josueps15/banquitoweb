import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBw9-MAZo8xY868jPBxXhMSF-HiA8ZKZTE",
  authDomain: "banquito-app.firebaseapp.com",
  projectId: "banquito-app",
  storageBucket: "banquito-app.appspot.com", 
  messagingSenderId: "166682053459",
  appId: "1:166682053459:web:45ab8c182055fe8a446fa6"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

export { app, db, auth };