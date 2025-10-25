"use client";

import { auth, googleProvider } from "@/lib/firebase";
import {
  signInWithPopup,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";

export async function signInWithGoogle() {
  await signInWithPopup(auth, googleProvider);
}

export async function emailSignUp(email: string, password: string) {
  await createUserWithEmailAndPassword(auth, email, password);
}

export async function emailSignIn(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email, password);
}

export async function doSignOut() {
  await signOut(auth);
}