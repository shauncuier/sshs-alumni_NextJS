<?php

namespace Database\Seeders;

use App\Models\BloodBank;
use App\Models\BloodRequest;
use App\Models\Camp;
use App\Models\CampRegistration;
use App\Models\Donation;
use App\Models\DonorProfile;
use App\Models\RequestNotification;
use App\Models\RequestResponse;
use App\Models\User;
use App\Support\Blood;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use RuntimeException;

/**
 * Made-up data for trying the app LOCALLY: donors, requests, banks, camps, donations.
 * Refuses to run anywhere but APP_ENV=local with SMS not live. Never touches the members connection.
 * Demo phones use 0199900xxxx; demo emails end in @demo.test.
 *
 *   php artisan db:seed --class=DemoSeeder
 */
class DemoSeeder extends Seeder
{
    private const FIRST = ['রাকিব', 'সাকিব', 'তানভীর', 'নাফিসা', 'ফারহানা', 'মেহেদী', 'আরিফ', 'সুমাইয়া', 'জান্নাত', 'ইমরান', 'রুবেল', 'শারমিন', 'নাঈম', 'তাসনিম', 'সাদিয়া', 'মাহমুদ', 'রিয়াদ', 'আয়েশা', 'হাসান', 'তৃষা'];

    private const FIRST_EN = ['Rakib', 'Sakib', 'Tanvir', 'Nafisa', 'Farhana', 'Mehedi', 'Arif', 'Sumaiya', 'Jannat', 'Imran', 'Rubel', 'Sharmin', 'Naim', 'Tasnim', 'Sadia', 'Mahmud', 'Riyad', 'Ayesha', 'Hasan', 'Trisha'];

    private const LAST = [['হোসেন', 'Hossain'], ['চৌধুরী', 'Chowdhury'], ['ইসলাম', 'Islam'], ['আহমেদ', 'Ahmed'], ['রহমান', 'Rahman'], ['উদ্দিন', 'Uddin'], ['আক্তার', 'Akter'], ['করিম', 'Karim']];

    private const AREAS = [
        'chattogram' => ['Sitakunda', 'Kumira', 'Bhatiari', 'Mirsharai', 'Agrabad', 'Halishahar', 'Pahartali', 'Hathazari'],
        'dhaka' => ['Mirpur', 'Uttara', 'Dhanmondi', 'Savar'],
        'feni' => ['Feni Sadar'],
        'cumilla' => ['Kandirpar'],
        'coxsbazar' => ['Kolatoli'],
    ];

    public function run(): void
    {
        if (! app()->environment('local') || config('blood.sms.mode') === 'live') {
            throw new RuntimeException('DemoSeeder runs only locally (APP_ENV=local, SMS_MODE not live).');
        }
        if (User::where('email', 'like', '%@demo.test')->exists()) {
            $this->command?->warn('Demo data already there. Run migrate:fresh first for a clean set.');

            return;
        }

        mt_srand(2026);
        $today = CarbonImmutable::today();

        // Staff to sign in with (OTP codes go to storage/logs/sms.log locally).
        $admin = User::create(['phone' => '01999000001', 'email' => 'admin@demo.test', 'name' => 'Demo Admin', 'name_bn' => 'ডেমো অ্যাডমিন', 'batch' => 2008, 'role' => 'admin', 'source' => 'signup', 'phone_verified_at' => now()]);
        User::create(['phone' => '01999000002', 'email' => 'moderator@demo.test', 'name' => 'Demo Moderator', 'name_bn' => 'ডেমো মডারেটর', 'batch' => 2012, 'role' => 'moderator', 'source' => 'signup', 'phone_verified_at' => now()]);
        DonorProfile::create(['user_id' => $admin->id, 'blood_group' => 'B+', 'district' => 'chattogram', 'area' => 'Sitakunda', 'verified_at' => now(), 'show_on_board' => true]);

        // 70 donors: mostly Chattogram, a realistic group mix, some paused / resting / unverified.
        $groupWeights = ['O+' => 30, 'B+' => 26, 'A+' => 22, 'AB+' => 8, 'O-' => 4, 'A-' => 4, 'B-' => 4, 'AB-' => 2];
        $donors = [];
        for ($i = 0; $i < 70; $i++) {
            $f = mt_rand(0, count(self::FIRST) - 1);
            [$lastBn, $lastEn] = self::LAST[mt_rand(0, count(self::LAST) - 1)];
            $district = $this->pick(['chattogram' => 70, 'dhaka' => 14, 'feni' => 6, 'cumilla' => 5, 'coxsbazar' => 5]);
            $areas = self::AREAS[$district];
            $user = User::create([
                'phone' => sprintf('01999%06d', 100 + $i),
                'email' => $i % 3 === 0 ? null : 'donor'.($i + 1).'@demo.test',
                'name' => self::FIRST_EN[$f].' '.$lastEn,
                'name_bn' => self::FIRST[$f].' '.$lastBn,
                'batch' => mt_rand(1995, 2022),
                'source' => $i % 4 === 0 ? 'signup' : 'member',
                'member_id' => $i % 4 === 0 ? null : sprintf('demo-%04d', $i),
                'phone_verified_at' => now(),
            ]);
            $donated = null;
            $roll = mt_rand(1, 100);
            if ($roll <= 25) {
                $donated = $today->subDays(mt_rand(5, 110));     // resting
            } elseif ($roll <= 60) {
                $donated = $today->subDays(mt_rand(130, 700));   // ready again
            }
            $profile = DonorProfile::create([
                'user_id' => $user->id,
                'blood_group' => $this->pick($groupWeights),
                'district' => $district,
                'area' => $areas[mt_rand(0, count($areas) - 1)],
                'available' => mt_rand(1, 100) > 10,
                'opted_out' => mt_rand(1, 100) <= 3,
                'show_on_board' => mt_rand(1, 100) <= 60,
                'verified_at' => mt_rand(1, 100) <= 95 ? now() : null,
            ]);
            // Donation history: 0-8 past donations, the newest = last_donated.
            $count = $donated ? mt_rand(1, 8) : 0;
            $date = $donated;
            for ($d = 0; $d < $count; $d++) {
                Donation::create(['user_id' => $user->id, 'donated_on' => $date, 'source' => $d === 0 ? 'reported' : 'legacy', 'place' => $d % 2 ? 'CMCH' : null]);
                $date = $date->subDays(mt_rand(125, 260));
            }
            $profile->refreshLastDonated();
            $donors[] = $user;
        }

        // Blood banks and hospitals (demo names and numbers).
        $banks = [
            ['Chattogram Medical College Hospital Blood Bank', 'চট্টগ্রাম মেডিকেল কলেজ হাসপাতাল ব্লাড ব্যাংক', 'hospital', 'chattogram', 'Panchlaish', true],
            ['Sitakunda Upazila Health Complex', 'সীতাকুণ্ড উপজেলা স্বাস্থ্য কমপ্লেক্স', 'hospital', 'chattogram', 'Sitakunda', true],
            ['Demo Volunteer Blood Group', 'ডেমো স্বেচ্ছাসেবী রক্তদান সংগঠন', 'organization', 'chattogram', 'Agrabad', false],
            ['Demo Diagnostic Blood Centre', 'ডেমো ডায়াগনস্টিক ব্লাড সেন্টার', 'blood_bank', 'chattogram', 'GEC Circle', true],
            ['Dhaka Medical College Hospital Blood Bank', 'ঢাকা মেডিকেল কলেজ হাসপাতাল ব্লাড ব্যাংক', 'hospital', 'dhaka', 'Bakshibazar', true],
            ['Feni General Hospital', 'ফেনী জেনারেল হাসপাতাল', 'hospital', 'feni', 'Feni Sadar', false],
        ];
        foreach ($banks as $n => [$name, $bn, $type, $district, $address, $is24]) {
            BloodBank::create([
                'name' => $name, 'name_bn' => $bn, 'type' => $type, 'district' => $district,
                'address' => $address, 'phones' => [sprintf('01999%06d', 900 + $n)],
                'hours' => $is24 ? null : '9 AM – 5 PM', 'is_24h' => $is24, 'verified' => $n !== 2, 'active' => true,
            ]);
        }

        // Requests in every state.
        $requesters = array_slice($donors, 50, 12);
        $plans = [
            ['open', 'O+', 2, 'Chattogram Medical College Hospital', 'chattogram', 0, 0],
            ['open', 'B-', 1, 'Sitakunda Upazila Health Complex', 'chattogram', 1, 0],
            ['open', 'A+', 3, 'Parkview Hospital', 'chattogram', 2, 0],
            ['matched', 'O+', 2, 'Chattogram Medical College Hospital', 'chattogram', 1, 3],
            ['matched', 'AB+', 1, 'Square Hospital', 'dhaka', 0, 1],
            ['open', 'O-', 1, 'Feni General Hospital', 'feni', 3, 0],
            ['fulfilled', 'B+', 2, 'Max Hospital', 'chattogram', -3, 2],
            ['fulfilled', 'A+', 1, 'CMCH Ward 12', 'chattogram', -10, 1],
            ['fulfilled', 'O+', 1, 'Imperial Hospital', 'chattogram', -20, 1],
            ['expired', 'AB-', 1, 'Cox\'s Bazar Sadar Hospital', 'coxsbazar', -6, 0],
            ['closed', 'B+', 1, 'National Hospital', 'chattogram', -2, 0],
            ['cancelled', 'A-', 1, 'Dhaka Medical College Hospital', 'dhaka', -1, 0],
        ];
        foreach ($plans as $n => [$status, $group, $units, $hospital, $district, $inDays, $yes]) {
            $who = $requesters[$n];
            $created = $today->addDays(min(0, $inDays))->subHours(mt_rand(1, 30));
            $r = BloodRequest::create([
                'code' => BloodRequest::newCode(),
                'requester_id' => $who->id,
                'patient_group' => $group,
                'units' => $units,
                'units_received' => $status === 'fulfilled' ? $units : ($status === 'matched' ? max(0, $units - 1) : 0),
                'hospital' => $hospital,
                'district' => $district,
                'needed_by' => $today->addDays($inDays),
                'contact_name' => $who->name,
                'contact_phone' => $who->phone,
                'note' => $n % 3 === 0 ? 'রোগীর অপারেশন, দয়া করে দ্রুত যোগাযোগ করুন।' : null,
                'status' => $status,
                'closed_at' => in_array($status, ['fulfilled', 'closed', 'expired', 'cancelled'], true) ? $created->addDay() : null,
                'created_at' => $created,
                'updated_at' => $created,
            ]);
            $matches = DonorProfile::ready()->whereIn('blood_group', Blood::compatibleDonorGroups($group))
                ->where('district', $district)->where('user_id', '!=', $who->id)->limit(12)->pluck('user_id');
            foreach ($matches as $k => $uid) {
                RequestNotification::create(['request_id' => $r->id, 'user_id' => $uid, 'token' => BloodRequest::newToken(), 'by_sms' => true, 'by_email' => $k % 2 === 0, 'created_at' => $created]);
                if ($k < $yes) {
                    RequestResponse::create(['request_id' => $r->id, 'user_id' => $uid, 'status' => $status === 'fulfilled' ? 'donated' : 'can_donate']);
                    if ($status === 'fulfilled') {
                        Donation::create(['user_id' => $uid, 'donated_on' => $r->needed_by, 'source' => 'request', 'request_id' => $r->id, 'place' => $hospital]);
                        DonorProfile::where('user_id', $uid)->first()?->refreshLastDonated();
                    }
                } elseif ($k < $yes + 2) {
                    RequestResponse::create(['request_id' => $r->id, 'user_id' => $uid, 'status' => 'cannot']);
                }
            }
            $r->update(['notified_count' => $matches->count(), 'texted_count' => $matches->count()]);
        }

        // Camps: two coming, one past with attendance.
        $camps = [
            ['Victory Day Blood Donation Camp', 'বিজয় দিবস রক্তদান ক্যাম্প', 'Sitakunda Govt. High School', 'chattogram', $today->addDays(7)->setTime(9, 0), 80],
            ['Batch Reunion Donation Drive', 'ব্যাচ পুনর্মিলনী রক্তদান কর্মসূচি', 'Agrabad Community Hall', 'chattogram', $today->addDays(24)->setTime(10, 0), 50],
            ['Winter Blood Drive', 'শীতকালীন রক্তদান কর্মসূচি', 'Kumira Union Parishad', 'chattogram', $today->subDays(30)->setTime(9, 30), 40],
        ];
        foreach ($camps as $n => [$title, $bn, $venue, $district, $at, $cap]) {
            $camp = Camp::create([
                'title' => $title, 'title_bn' => $bn, 'venue' => $venue, 'district' => $district,
                'starts_at' => $at, 'ends_at' => $at->addHours(5), 'capacity' => $cap,
                'organizer' => 'প্রাক্তন সবুজিয়ান পরিষদ', 'contact_phone' => '01999000001',
                'description' => 'রক্তদানের আগে ভালো করে খেয়ে আসুন, পানি পান করুন। জাতীয় পরিচয়পত্র সঙ্গে আনুন।',
                'published' => true,
            ]);
            foreach (array_slice($donors, $n * 10, 10 + $n * 2) as $k => $u) {
                $past = $at->isPast();
                CampRegistration::create(['camp_id' => $camp->id, 'user_id' => $u->id, 'status' => $past ? ($k % 4 ? 'attended' : 'registered') : 'registered']);
            }
        }

        $this->command?->info(sprintf(
            'Demo: %d users, %d donors (%d ready), %d requests, %d banks, %d camps, %d donations. Admin phone 01999000001.',
            User::count(), DonorProfile::count(), DonorProfile::ready()->count(), BloodRequest::count(), BloodBank::count(), Camp::count(), Donation::count(),
        ));
    }

    /** @param array<string, int> $weights */
    private function pick(array $weights): string
    {
        $roll = mt_rand(1, array_sum($weights));
        foreach ($weights as $value => $w) {
            if (($roll -= $w) <= 0) {
                return (string) $value;
            }
        }

        return (string) array_key_first($weights);
    }
}
