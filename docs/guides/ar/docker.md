# التثبيت باستخدام Docker

أمر واحد يثبّت لوزيما مع قاعدة بياناتها على أي جهاز أو خادم عليه Docker. ولا تحتاج إلى تثبيت شيء آخر.

```sh
curl -fsSL https://raw.githubusercontent.com/Lozema/Lozema/develop/deploy/docker/install.sh | sh
```

ينتهي الأمر بطباعة العنوان، وهو `http://localhost:5000`، وكلمة مرور المستخدم `admin`. **تظهر كلمة المرور مرة واحدة**، فاحفظها.

تحتاج إلى [برنامج Docker](https://docs.docker.com/get-docker/) بالإصدار 25 أو أحدث وفيه `docker compose`، وإلى 4 جيجابايت من المساحة. ينزّل الأمر صورة جاهزة لأحدث حالة مختبرة، لمعالجات Intel وAMD وARM، مثل أجهزة Mac بمعالج Apple. وإن لم توجد صورة بناها جهازك، وذلك يأخذ بضع دقائق. وعلى Windows شغّل الأمر في طرفية WSL.

## الخيارات

اكتبها بعد `sh -s --`:

```sh
curl -fsSL https://raw.githubusercontent.com/Lozema/Lozema/develop/deploy/docker/install.sh | sh -s -- --demo --port 8000
```

| الخيار | ما يفعله |
| --- | --- |
| `--demo` | يضيف 500 شخص مخترع و68 منتجًا و520 طلبًا. للتجربة فقط |
| `--port 8000` | منفذ غير 5000 |
| `--domain office.example.com` | للخادم: يفتح لوزيما بهذا الاسم عبر HTTPS |
| `--version develop` | فرع آخر أو وسم آخر |
| `--folder ~/lozema` | مكان الإعدادات |

يتذكر الأمر هذه الخيارات، فلا يحتاج التحديث إلى كتابتها.

## على خادم يستخدمه غيرك

بدون `--domain` لا يفتح لوزيما إلا الجهاز نفسه. ومعه يفتحها الجميع عبر HTTPS:

1. وجّه الاسم إلى الخادم عند مزود النطاق.
2. افتح المنفذين 80 و443، على ألا يستخدمهما برنامج آخر.
3. شغّل الأمر مع `--domain office.example.com`.

الشهادة مجانية وتتجدد وحدها. ولا تضف `--demo` على خادم يستخدمه أشخاص حقيقيون.

بعد أول دخول يُعدّ مدير النظام الدخول بخطوتين: رمز من تطبيق على الهاتف. احتفظ برموز الاسترداد التي تعرضها الصفحة. وإن ضاع الهاتف والرموز معًا فأوقف الخطوة الثانية من الخادم:

```sh
cd ~/lozema
docker compose exec lozema ./Lozema.Admin second-step-off admin
```

## التحديث

شغّل الأمر نفسه مرة أخرى. تبقى البيانات وكلمات المرور والخيارات، وتتحدث قاعدة البيانات وحدها. وخذ نسخة قبل ذلك:

```sh
cd ~/lozema
docker compose exec -T database pg_dump -U postgres -Fc lozema > lozema.dump
```

## الوحدات

لا تقبل لوزيما إلا وحدات الناشرين المذكورين في إعداداتها. اكتب المفتاح العام في `~/lozema/settings.env`، وضع اسمك مكان `Acme`، ثم شغّل أمر التثبيت مرة أخرى:

```sh
printf 'Lozema_Modules__TrustedPublishers__Acme="%s"\n' "$(cat acme.public.pem)" >> ~/lozema/settings.env
```

وحدة الناشر الموثوق تستطيع كل ما يستطيعه التطبيق. ولغيره استخدم `IsolatedPublishers`، انظر [وحدات لا تثق بها](../../modules/isolation.md). ولكتابة وحدة: [ابدأ من هنا](modules.md).

## الإيقاف والإزالة

كل هذه الأوامر في المجلد `~/lozema`:

| ما تريده | الأمر |
| --- | --- |
| قراءة ما يكتبه التطبيق | `docker compose logs lozema` |
| الإيقاف | `docker compose stop` |
| التشغيل من جديد | `docker compose start` |
| الإزالة مع بقاء البيانات | `docker compose down` |
| الإزالة **مع كل البيانات**، ولا شيء يعيدها | `docker compose down --volumes`، ثم احذف المجلد |

في المجلد كلمات مرور قاعدة البيانات داخل الملف `.env`. وبدونه لا تُفتح البيانات، فاحتفظ بنسخة منه في مكان آمن.
