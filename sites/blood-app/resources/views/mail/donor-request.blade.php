আসসালামু আলাইকুম {{ $donor->name_bn ?: $donor->name }},

{{ $request->patient_group }} রক্ত দরকার। আপনি কি দিতে পারবেন?
Someone needs {{ $request->patient_group }} blood. Can you give?

হাসপাতাল / Hospital: {{ $request->hospital }}
জেলা / District: {{ $district }}
ব্যাগ / Bags: {{ $request->units }}
কবের মধ্যে / Needed by: {{ $request->needed_by->format('j M Y') }}
@if ($request->note)
নোট / Note: {{ $request->note }}
@endif

উত্তর দিন (হ্যাঁ বা না) — সাইন ইন লাগবে না:
Answer yes or no here — no sign-in needed:
{{ $url }}

"হ্যাঁ" চাপলে রোগীর লোকজনের নম্বর দেখতে পাবেন এবং তারা আপনার নম্বর পাবেন।
When you say yes, you see the family's number and they get yours.

---
বিরতি নিতে বা তালিকা ছাড়তে / To pause or leave the list: {{ url('/me') }}
প্রাক্তন সবুজিয়ান পরিষদ · {{ config('app.url') }}
