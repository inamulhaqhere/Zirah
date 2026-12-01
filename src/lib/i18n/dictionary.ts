// Urdu strings for the public site's chrome, keyed by the English text they replace.
// Anything missing falls back to the English original, so a half-translated page still reads.
import type { Locale } from "./locale";

const URDU: Record<string, string> = {
  // Navigation
  Home: "ہوم",
  Courses: "کورسز",
  "Learning Approach": "طریقۂ تعلیم",
  Divisions: "شعبے",
  About: "ہمارے بارے میں",
  Contact: "رابطہ",
  Main: "مرکزی",
  // Header
  "Log in": "لاگ ان",
  "Join the Academy": "اکیڈمی میں شامل ہوں",
  "Search courses": "کورسز تلاش کریں",
  "Open menu": "مینو کھولیں",
  "Close menu": "مینو بند کریں",
  "Change language": "زبان تبدیل کریں",
  // Footer
  Academy: "اکیڈمی",
  Programs: "پروگرامز",
  "Get started": "آغاز کریں",
  "Verify a certificate": "سرٹیفکیٹ کی تصدیق",
  "MASTERY. ORIGINALITY. BELONGING.": "مہارت۔ اصلیت۔ تعلق۔",
  "Your starting point does not determine how far you can go.": "آپ کا نقطۂ آغاز طے نہیں کرتا کہ آپ کتنی دور جا سکتے ہیں۔",
  "All rights reserved.": "جملہ حقوق محفوظ ہیں۔",
  // Errors
  "This page didn’t load": "یہ صفحہ لوڈ نہیں ہو سکا",
  "Something went wrong on our side, and your data is safe. Try again, or go back to the homepage.":
    "ہماری طرف سے کچھ غلط ہو گیا، آپ کا ڈیٹا محفوظ ہے۔ دوبارہ کوشش کریں یا ہوم پیج پر واپس جائیں۔",
  "Try again": "دوبارہ کوشش کریں",
  "Back to homepage": "ہوم پیج پر واپس",
};

export function translate(locale: Locale, text: string): string {
  if (locale !== "ur") return text;
  return URDU[text] ?? text;
}

export const URDU_STRING_COUNT = Object.keys(URDU).length;
