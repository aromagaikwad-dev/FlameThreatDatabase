import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBJ0rbXsgqvL_uvi45jGIP5FO5R7htY1m8",
  authDomain: "flame-threat-database-c7490.firebaseapp.com",
  projectId: "flame-threat-database-c7490",
  storageBucket: "flame-threat-database-c7490.firebasestorage.app",
  messagingSenderId: "270382814092",
  appId:"1:270382814092:web:9e3bc7d909c287ee627ca9"
};


const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);