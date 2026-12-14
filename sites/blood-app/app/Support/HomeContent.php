<?php

namespace App\Support;

/** Home page FAQ: shown on the page and sent to search engines as FAQPage data, so both always match. */
final class HomeContent
{
    /** @return list<array{q: string, q_en: string, a: string, a_en: string}> */
    public static function faq(): array
    {
        $gap = (int) config('blood.gap_days', 120);
        $wait = (int) config('blood.requests.escalate_after_minutes', 45);

        return [
            [
                'q' => 'এই সেবার জন্য কি টাকা লাগে?',
                'q_en' => 'Does this service cost anything?',
                'a' => 'না। রোগীর পরিবারের জন্য সম্পূর্ণ বিনামূল্যে। অনুরোধ পাঠাতে বা দাতার সাথে যোগাযোগ করতে কোনো টাকা লাগে না। কেউ রক্তের বিনিময়ে টাকা চাইলে তা নেবেন না।',
                'a_en' => 'No. It is completely free for patients\' families. Never pay anyone for blood.',
            ],
            [
                'q' => 'অনুরোধ পাঠালে কী হয়?',
                'q_en' => 'What happens after I send a request?',
                'a' => 'রোগীর গ্রুপের সাথে মেলে, আপনার জেলায় আছেন এবং এখন রক্ত দিতে পারবেন এমন দাতারা সাথে সাথে এসএমএস পান। কেউ "আমি দিতে পারব" চাপলে তার নাম ও ফোন নম্বর আপনাকে এসএমএসে পাঠানো হয়।',
                'a_en' => 'Available donors with a matching group in your district get an SMS at once. When one taps "I can donate", you get their name and phone number by SMS.',
            ],
            [
                'q' => 'কেউ সাড়া না দিলে?',
                'q_en' => 'What if nobody answers?',
                'a' => "প্রায় {$wait} মিনিটের মধ্যে কেউ রাজি না হলে আরও দাতাকে নিজে থেকেই জানানো হয়, পরে পুরো বিভাগে। পাশাপাশি হাসপাতালের ব্লাড ব্যাংকের সাথেও যোগাযোগ রাখুন।",
                'a_en' => "If nobody agrees within about {$wait} minutes, more donors are told automatically, then the whole division. Keep in touch with the hospital blood bank too.",
            ],
            [
                'q' => 'দাতাদের ফোন নম্বর কেন দেখা যায় না?',
                'q_en' => 'Why are donor phone numbers hidden?',
                'a' => 'দাতাদের নিরাপত্তা ও গোপনীয়তার জন্য। নম্বর শুধু তখনই আপনার কাছে যায় যখন দাতা নিজে রাজি হন।',
                'a_en' => 'To protect donors\' privacy. A donor\'s number reaches you only when that donor agrees to help.',
            ],
            [
                'q' => 'কে রক্ত দিতে পারেন?',
                'q_en' => 'Who can give blood?',
                'a' => "সাধারণত ১৮–৬০ বছর বয়সী, অন্তত ৫০ কেজি ওজনের সুস্থ মানুষ, শেষ রক্তদানের পর {$gap} দিন পার হলে। বিস্তারিত \"কে রক্ত দিতে পারেন\" পাতায়।",
                'a_en' => "Usually healthy people aged 18–60, at least 50 kg, {$gap} days after their last donation.",
            ],
            [
                'q' => 'আমি কীভাবে রক্তদাতা হব?',
                'q_en' => 'How do I become a donor?',
                'a' => 'ফোন নম্বর দিয়ে এক মিনিটে যোগ দিন। আপনার নম্বর কখনো প্রকাশ হয় না, প্রতিটি অনুরোধে আপনি নিজে "হ্যাঁ" বা "না" বলেন, আর চাইলে যেকোনো সময় বিরতি নিতে পারেন। পরিষদের সদস্যদের রক্তের গ্রুপ দেওয়া থাকলে তারা আগে থেকেই তালিকায় আছেন।',
                'a_en' => 'Join in a minute with your phone number. Your number is never shown, you say yes or no to each request, and you can pause any time. Association members with a blood group on file are already listed.',
            ],
        ];
    }
}
