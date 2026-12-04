import { db } from "./firebase";
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc
} from "firebase/firestore";

const villainsCollection = collection(db, "villains");

export async function getVillains() {
  const snapshot = await getDocs(villainsCollection);

  return snapshot.docs.map((item) => ({
    ...item.data(),
    _id: item.id
  }));
}

export async function createVillain(data) {
  const result = await addDoc(villainsCollection, data);

  return {
    ...data,
    _id: result.id
  };
}

export async function updateVillain(id, data) {
  const villainRef = doc(db, "villains", id);

  await updateDoc(villainRef, data);

  return {
    ...data,
    _id: id
  };
}

export async function removeVillain(id) {
  const villainRef = doc(db, "villains", id);

  await deleteDoc(villainRef);
}