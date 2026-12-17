/**
 * Instant local script conversion for the chat dock.
 * Urdu/Hindi script -> Roman Urdu. English text passes through unchanged.
 * Runs in the browser with no network call, so it adds no latency.
 */

const COMMON_WORDS: Record<string, string> = {
  "ہے": "hai", "ہیں": "hain", "میں": "mein", "کو": "ko", "کا": "ka",
  "کی": "ki", "کے": "ke", "اور": "aur", "یہ": "yeh", "وہ": "woh",
  "نہیں": "nahi", "کیا": "kya", "آپ": "aap", "ہم": "hum", "تم": "tum",
  "سے": "se", "پر": "par", "بھی": "bhi", "تو": "to", "نے": "ne",
  "گا": "ga", "گی": "gi", "گے": "ge", "تھا": "tha", "تھی": "thi",
  "تھے": "the", "کر": "kar", "ہو": "ho", "رہا": "raha", "رہی": "rahi",
  "رہے": "rahe", "لیے": "liye", "اس": "is", "ان": "in", "ایک": "ek",
  "اب": "ab", "جب": "jab", "اگر": "agar", "لیکن": "lekin",
  "کیونکہ": "kyunke", "کیوں": "kyun", "کیسے": "kaise", "کہاں": "kahan",
  "کب": "kab", "کون": "kaun", "سلام": "salaam", "السلام": "assalam",
  "وعلیکم": "wa alaikum", "شکریہ": "shukriya", "ٹھیک": "theek",
  "اچھا": "acha", "بہت": "bohot", "زیادہ": "ziada", "کم": "kam",
  "آج": "aaj", "کل": "kal", "پھر": "phir", "پہلے": "pehle",
  "بعد": "baad", "ساتھ": "saath", "بغیر": "baghair", "طرف": "taraf",
  "بارے": "bare", "حوالے": "hawale", "سوال": "sawal", "جواب": "jawab",
  "سمجھ": "samajh", "آئی": "aayi", "آیا": "aaya", "چاہتے": "chahte",
  "چاہیے": "chahiye", "ہوتا": "hota", "ہوتی": "hoti", "ہوتے": "hote",
  "ہونا": "hona", "ہوگا": "hoga", "ہوگی": "hogi", "کرتا": "karta",
  "کرتی": "karti", "کرتے": "karte", "کرنا": "karna", "کرے": "kare",
  "کریں": "karein", "دیکھتے": "dekhte", "دیکھو": "dekho",
  "بتاؤ": "batao", "بتاتا": "batata", "بتاتی": "batati",
  "مثال": "misal", "جیسے": "jaise", "جیسا": "jaisa", "جیسی": "jaisi",
  "طرح": "tarah", "ذریعے": "zariye", "ذریعہ": "zariya",
  "صرف": "sirf", "ہر": "har", "سب": "sab", "کچھ": "kuch",
  "کوئی": "koi", "دوسرے": "doosre", "دوسرا": "doosra",
  "پہلا": "pehla", "نیا": "naya", "پرانا": "purana",
  "بڑا": "bara", "بڑی": "bari", "چھوٹا": "chhota", "چھوٹی": "chhoti",
  "مشین": "machine", "کمپیوٹر": "computer", "ڈیٹا": "data",
  "معلومات": "maloomat", "انسان": "insan", "انسانی": "insani",
  "دماغ": "dimagh", "سوچ": "soch", "فیصلے": "faisle", "فیصلہ": "faisla",
  "مدد": "madad", "استعمال": "istemal", "سیکھ": "seekh",
  "سیکھتا": "seekhta", "سیکھتی": "seekhti", "سیکھتے": "seekhte",
  "پیٹرن": "pattern", "پیٹرنز": "patterns", "سسٹم": "system",
  "ٹیکنالوجی": "technology", "مصنوعی": "masnooi", "ذہانت": "zahanat",
  "یعنی": "yani", "بات": "baat", "کریں": "karein", "گے۔": "ge.", "ہے؟": "hai?", "ہیں؟": "hain?",
  "है": "hai", "हैं": "hain", "में": "mein", "को": "ko", "का": "ka",
  "की": "ki", "के": "ke", "और": "aur", "यह": "yeh", "वह": "woh",
  "नहीं": "nahi", "क्या": "kya", "आप": "aap", "हम": "hum",
  "से": "se", "पर": "par", "भी": "bhi", "तो": "to", "ने": "ne",
  "किस": "kis", "तरह": "tarah", "कैसे": "kaise", "क्यों": "kyun",
  "काम": "kaam", "करता": "karta", "करती": "karti", "करते": "karte",
  "होता": "hota", "होती": "hoti", "रहा": "raha", "रही": "rahi",
  "लिए": "liye", "एक": "ek", "अब": "ab", "जब": "jab",
  "अगर": "agar", "लेकिन": "lekin", "बहुत": "bohot",
  "अच्छा": "acha", "ठीक": "theek", "समझ": "samajh",
  "सवाल": "sawal", "जवाब": "jawab", "मिसाल": "misal",
  "जैसे": "jaise", "सिर्फ": "sirf", "हर": "har", "सब": "sab",
  "कुछ": "kuch", "कोई": "koi", "दूसरे": "doosre",
  "पैटर्न": "pattern", "पैटर्न्स": "patterns", "रिकॉग्नाइज़": "recognize",
  "रिकॉग्नाइज": "recognize", "वर्क": "work", "डेटा": "data",
  "मशीन": "machine", "कंप्यूटर": "computer", "इंसान": "insan",
  "दिमाग": "dimagh", "फैसले": "faisle", "मदद": "madad",
};

const URDU_CHARS: Record<string, string> = {
  "آ": "aa", "ا": "a", "ب": "b", "پ": "p", "ت": "t", "ٹ": "t",
  "ث": "s", "ج": "j", "چ": "ch", "ح": "h", "خ": "kh", "د": "d",
  "ڈ": "d", "ذ": "z", "ر": "r", "ڑ": "r", "ز": "z", "ژ": "zh",
  "س": "s", "ش": "sh", "ص": "s", "ض": "z", "ط": "t", "ظ": "z",
  "ع": "", "غ": "gh", "ف": "f", "ق": "q", "ک": "k", "گ": "g",
  "ل": "l", "م": "m", "ن": "n", "ں": "n", "و": "w", "ہ": "h",
  "ھ": "h", "ء": "", "ی": "i", "ے": "e", "ئ": "y", "ؤ": "o",
  "ۓ": "e", "ة": "t", "أ": "a", "إ": "i", "ٰ": "a",
  "َ": "a", "ُ": "u", "ِ": "i", "ّ": "", "ْ": "",
  "ً": "an", "ٌ": "un", "ٍ": "in", "۔": ".", "؟": "?",
  "،": ",", "؛": ";", "٪": "%",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
};

const HINDI_CONSONANTS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng",
  "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
  "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "f", "ब": "b", "भ": "bh", "म": "m",
  "य": "y", "र": "r", "ल": "l", "व": "w", "श": "sh",
  "ष": "sh", "स": "s", "ह": "h", "ड़": "r", "ढ़": "rh",
  "क़": "q", "ख़": "kh", "ग़": "gh", "ज़": "z", "फ़": "f",
};

const HINDI_VOWELS: Record<string, string> = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo",
  "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऋ": "ri",
};

const HINDI_MATRAS: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ृ": "ri",
  "ं": "n", "ँ": "n", "ः": "h", "ॅ": "e", "ॉ": "o",
};

function transliterateHindiWord(word: string): string {
  let result = "";
  const chars = Array.from(word);
  for (let i = 0; i < chars.length; i++) {
    const char = chars[i];
    const next = chars[i + 1];
    if (HINDI_CONSONANTS[char]) {
      result += HINDI_CONSONANTS[char];
      if (next === "्") {
        i++; // halant: no inherent vowel
      } else if (next && HINDI_MATRAS[next]) {
        result += HINDI_MATRAS[next];
        i++;
      } else if (next !== undefined) {
        result += "a";
      }
    } else if (HINDI_VOWELS[char]) {
      result += HINDI_VOWELS[char];
    } else if (HINDI_MATRAS[char]) {
      result += HINDI_MATRAS[char];
    } else if (char === "।") {
      result += ".";
    } else if (char >= "०" && char <= "९") {
      result += String(char.charCodeAt(0) - "०".charCodeAt(0));
    } else {
      result += char;
    }
  }
  return result;
}

function transliterateUrduWord(word: string): string {
  let result = "";
  for (const char of word) {
    result += URDU_CHARS[char] ?? char;
  }
  return result
    .replace(/([aeiou])\1{2,}/g, "$1$1")
    .replace(/h(?=[bcdfgjklmnpqrstvwxz])/g, "h");
}

export function toRomanUrdu(text: string): string {
  if (!/[\u0600-\u06FF\u0900-\u097F]/.test(text)) return text;

  return text
    .split(/(\s+)/)
    .map((part) => {
      if (!part.trim()) return part;
      const trailing = part.match(/[؟?۔.!،,؛;:]+$/)?.[0] ?? "";
      const core = trailing ? part.slice(0, -trailing.length) : part;
      const common = COMMON_WORDS[core] ?? COMMON_WORDS[part];
      if (common) {
        return common + trailing.replace("؟", "?").replace("۔", ".").replace("،", ",");
      }
      if (/[\u0900-\u097F]/.test(core)) {
        return transliterateHindiWord(core) + trailing;
      }
      if (/[\u0600-\u06FF]/.test(core)) {
        return transliterateUrduWord(core) + trailing.replace("؟", "?").replace("۔", ".").replace("،", ",");
      }
      return part;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}
