# Security

## Report a fault

**Do not write it into an issue, a pull request or a discussion.** Those are public at once.

Send a [private report on GitHub](https://github.com/Lozema/Lozema/security/advisories/new). Only you and the people who maintain Lozema can read it. You need a GitHub account. Arabic and English are both fine.

Say what somebody could do with the fault, how to repeat it, and which version or commit you used. Leave out real data of people.

## الإبلاغ عن خطأ في الأمان

**لا تكتبه في موضوع أو طلب دمج أو نقاش**، فهي علنية فورًا.

أرسل [بلاغًا خاصًا على GitHub](https://github.com/Lozema/Lozema/security/advisories/new). لا يقرؤه إلا أنت والقائمون على لوزيما. تحتاج إلى حساب على GitHub، ويمكنك الكتابة بالعربية أو بالإنجليزية.

اذكر ما يمكن فعله بهذا الخطأ، وكيف يتكرر، والإصدار أو الـ commit الذي استخدمته. ولا ترسل بيانات حقيقية لأشخاص.

## Versions

Nothing has been released. Repairs go into the branch `develop`.

## What is checked

With every change: secrets in all commits, known faults in npm and NuGet packages, and the rules in [docs/SECURITY-CONTROLS.md](docs/SECURITY-CONTROLS.md). [docs/SECURITY-REVIEW.md](docs/SECURITY-REVIEW.md) says what was reviewed and what is open.
