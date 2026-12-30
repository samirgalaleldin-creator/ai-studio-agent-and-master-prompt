---
name: arabic-script
description: Write and check Arabic narration, on-screen text, captions and post text in clear Modern Standard Arabic, including number grammar and spelling for the voice. Use for any Arabic episode or caption.
---
# الكتابة بالعربية

Think in Arabic from the first line. A translated script sounds translated.

## Style

- Modern Standard Arabic a curious 18-year-old follows on first hearing. Prefer the everyday word: «بنى» over «شيّد», unless the formal word is the exact term.
- Short verbal sentences. Start with the verb when it moves the story: «يرتفع البرج»، not «إن البرج يرتفع».
- Avoid padding: «يُعتبر»، «تم + مصدر»، «قام بـ»، «بشكل كبير»، «من الجدير بالذكر». Write «صُبّت البلاطة» or «صبّوا البلاطة», not «تم صب البلاطة».
- Keep a technical term when it is right, and explain it in three words the first time.
- Vary openings. Two sentences in a row should not start the same way.
- Avoid a word that means something odd in a large dialect. When in doubt, ask the creator.

## Numbers

Digits go in `narration` (Western digits: 828). Words go in `say`, spelled as spoken, with the same number of sentences. The counted noun changes with the number:

| Number | Counted noun | Example |
|---|---|---|
| 1, 2 | No numeral needed | متر واحد، متران |
| 3 to 10 | Plural, genitive; the number takes the opposite gender | ثلاثة أمتار، ثلاث طبقات |
| 11 to 99 | Singular, accusative | خمسون مترًا، تسعون وتدًا |
| 100, 1,000, million | Singular, genitive | مئة متر، ألف متر |
| Mixed | Follows the last part spoken | 828 مترًا، 105 أمتار، 3,800 متر |

- 11 and 12 match the noun's gender in both parts: أحد عشر مترًا، إحدى عشرة طبقة. For 13 to 19 the unit takes the opposite gender and the ten matches: ثلاثة عشر مترًا، ثلاث عشرة طبقة.
- Decimals: «ثلاثة أمتار وسبعة أعشار المتر» reads better than «ثلاثة فاصل سبعة».
- «نحو» and «قرابة» mean about. «أكثر من» means above. Match the source: they are not the same.
- Do not mix ٣ and 3 in one film. This studio shows Western digits.

## Spelling and marks

- Check: همزة القطع والوصل (أول، استخدم)، ة/ه، ى/ي، ـًا على الألف (مترًا)، مسافة بعد الفاصلة لا قبلها. Use ، ؛ ؟
- Add تشكيل only where a wrong reading is likely: «حمّلوا»، «يُعدّ»، «العُمق». That is for text people read. In `say`, vowel every word, and stop on a sukoon before each comma or full stop, writing a final ة as ه («تَجْرِيبِيَّه.»). In episode 1 this cut misheard letters by more than half. The words must stay the same as `narration`.
- Foreign names: the common Arabic form, the same way every time.

## On screen

- Titles of two to five words. Never put space between Arabic letters, and never fake bold or slant.
- Start from the right: text, bars, lists and the direction of reading. Real-world directions stay real: a map or a building is not mirrored.
- Break a line at a meaning, never between a preposition and its noun, or a number and its unit.

## Check aloud

Read it at normal speed. Change any sentence you had to start again. Then have a native speaker read it before the script gate: say UNCHECKED if nobody has.
