# تحديث وحدات دراية

1. أضف أو حدّث ملف `diraya_source_of_truth_unitNN.json` في `content/source-of-truth/`.
2. أضف أو حدّث مدخل الملف في `diraya_source_of_truth_index.json` في المجلد نفسه. تُستخدم أرقام مجلدات دراية في روابط الموقع، وليست بالضرورة أرقام الوحدات في التدرج الرسمي.
3. شغّل `python3 scripts/import-source-of-truth.py` ثم `npm run validate:content` و`npm run build`.
4. احفظ ملفات المصدر والملف المولّد معًا. لا تعدّل `src/data/units/source-of-truth.json` يدويًا.

المحوّل يقرأ الإصدار 2.0.0، ويضع الأسئلة ذات الإجابة الواحدة في الاختبار، والأسئلة الأخرى في المراجعة الذاتية. الصور والأنشطة القديمة للوحدة السادسة تُقرأ من `src/data/units/unit06.json`.
