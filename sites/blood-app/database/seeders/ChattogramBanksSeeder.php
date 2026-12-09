<?php

namespace Database\Seeders;

use App\Models\BloodBank;
use Illuminate\Database\Seeder;

/**
 * Blood banks, hospitals and volunteer blood groups near Sitakunda and in Chattogram city,
 * researched December 2026.
 *
 * verified = true only where a number comes from the place's own site or page, the DGHS facility
 * registry or the Red Crescent's own list (source noted per row). Rows found on Google Maps only
 * are verified = false. place = Google Maps place id, used for the map link.
 * Safe to run again: rows are matched by name and updated.
 */
class ChattogramBanksSeeder extends Seeder
{
    public function run(): void
    {
        foreach (self::rows() as [$name, $nameBn, $type, $address, $phones, $place, $is24h, $verified]) {
            $query = rawurlencode($name.($address ? ', '.$address : '').', Chattogram');
            BloodBank::updateOrCreate(['name' => $name], [
                'name_bn' => $nameBn,
                'type' => $type,
                'district' => 'chattogram',
                'address' => $address,
                'phones' => $phones,
                'hours' => null,
                'is_24h' => $is24h,
                'map_url' => 'https://www.google.com/maps/search/?api=1&query='.$query.($place ? '&query_place_id='.$place : ''),
                'verified' => $verified,
                'active' => true,
            ]);
        }
    }

    /** @return list<array{string, string, string, ?string, list<string>, ?string, bool, bool}> */
    public static function rows(): array
    {
        $bank = 'blood_bank';
        $hosp = 'hospital';
        $org = 'organization';

        return [
            // ---- Sitakunda and the highway towards the city ----
            // theinfoport.com (DGHS code 10000838), doctorspedia.co, Google Maps
            ['Sitakunda Upazila Health Complex', 'সীতাকুণ্ড উপজেলা স্বাস্থ্য কমপ্লেক্স', $hosp, 'Dhaka-Chattogram Highway, Sitakunda', ['01730324456', '01819002243'], 'ChIJ9Y2hR7MyUzcR3LlnYARYSmc', true, false],
            // bitid.portal.gov.bd contact page + DGHS facility registry 2245
            ['BITID Fouzderhat', 'বিআইটিআইডি, ফৌজদারহাট', $hosp, 'Salimpur, Fouzderhat, Sitakunda', ['02333398016', '01730747877'], 'ChIJBcYt9EjZrDARbv7gCV1ANtw', false, true],
            ['Sitakunda Modern Hospital', 'সীতাকুণ্ড মডার্ন হাসপাতাল', $hosp, 'Dhaka-Chattogram Highway, Sitakunda', ['01849727858'], 'ChIJ35sHXbQyUzcRTpsCgTKX6SI', false, false],
            ['Sitakunda General Hospital & Diagnostic Center', 'সীতাকুণ্ড জেনারেল হাসপাতাল অ্যান্ড ডায়াগনস্টিক সেন্টার', $hosp, 'Dhaka Trunk Road, Sitakunda', ['01883011262'], 'ChIJ2TbrJrQyUzcRSj8B0kC5q_s', false, false],
            ['National Hospital Sitakunda', 'ন্যাশনাল হাসপাতাল, সীতাকুণ্ড', $hosp, 'Bazar Road, Sitakunda', ['01866944251'], 'ChIJjUc6h7YyUzcRhmEi7GJh2T8', false, false],
            ['Maa O Shishu General Hospital Sitakunda', 'মা ও শিশু জেনারেল হাসপাতাল, সীতাকুণ্ড', $hosp, 'Bhuiyan Tower, Uttar Bazar Road, Sitakunda', ['01897624538'], 'ChIJn8XaEgAzUzcRLuB4pqhgHl4', false, false],
            ['Maternity Care Hospital Sitakunda', 'ম্যাটারনিটি কেয়ার হাসপাতাল, সীতাকুণ্ড', $hosp, 'Dhaka-Chattogram Highway, Sitakunda', ['01887774675'], 'ChIJ07-mxRozUzcR3BOlAiDOquo', false, false],
            ['Care Hospital & Diagnostic Center Sitakunda', 'কেয়ার হাসপাতাল অ্যান্ড ডায়াগনস্টিক সেন্টার, সীতাকুণ্ড', $hosp, 'Saidpur, Sitakunda', ['01894993586'], 'ChIJCVQ0IgAzUzcRG6Yh1nmKUJ8', false, false],
            ['Sitakunda Jubo Blood Bank', 'সীতাকুণ্ড যুব ব্লাড ব্যাংক', $org, 'Sitakunda', ['01558916953'], 'ChIJ485QBgvRrDARa86mwALRb2Q', false, false],
            ['BSBA Hospital', 'বিএসবিএ হাসপাতাল', $hosp, 'Bhatiary Station Road, Bhatiary', ['0312780756'], 'ChIJ_5TUa67QrDAR4JZCDl4Aafg', false, false],
            ['Birshrestha Nur Mohammad Hospital', 'বীরশ্রেষ্ঠ নূর মোহাম্মদ হাসপাতাল', $hosp, 'Shaheed Khaleque Sharani, Salimpur', ['01762393823'], 'ChIJ-cc8VvLZrDARxG9MUxkSkQQ', false, false],
            ['Chattogram University Medical Centre', 'চট্টগ্রাম বিশ্ববিদ্যালয় মেডিকেল সেন্টার', $hosp, 'Chattogram University, Hathazari', ['01764565703'], 'ChIJRwjaEFjWrDARz_Em8BoQPHA', false, false],

            // ---- Blood banks in the city ----
            // bdrcs.org/donate-blood (Red Crescent's own list) + Google Maps
            ['Fatema Begum Red Crescent Blood Center', 'ফাতেমা বেগম রেড ক্রিসেন্ট ব্লাড সেন্টার', $bank, '395 Anderkilla', ['01819353445', '031620926', '031612395'], 'ChIJVcnWalwnrTARYvAaq4NsSlo', false, true],
            // own Facebook page + doctoraidbd, doctorguidebd, pulseservicesbd, Google Maps
            ['Chattogram Blood Bank & Transfusion Centre', 'চট্টগ্রাম ব্লাড ব্যাংক অ্যান্ড ট্রান্সফিউশন সেন্টার', $bank, 'Mayabini Building, 57 K B Fazlul Kader Road, CMCH East Gate, Panchlaish', ['01837690914', '01767656269'], 'ChIJ693lD-snrTARQ66Vwnc3RX4', false, false],
            ['Blood Bank, CMCH area', 'ব্লাড ব্যাংক, চমেক এলাকা', $bank, 'Near Chattogram Medical College, Panchlaish', ['01832539690'], 'ChIJreT1bcDZrDARby3oZG5id4Q', false, false],
            ['Epic Blood Bank', 'এপিক ব্লাড ব্যাংক', $bank, '36 K B Fazlul Kader Road, opposite CMCH East Gate', ['01894712426'], 'ChIJg-yPeG4nrTARhPzYhJJ99aM', false, false],
            ['Landsteiner Blood Bank & Transfusion Medicine Centre', 'ল্যান্ডস্টেনার ব্লাড ব্যাংক অ্যান্ড ট্রান্সফিউশন মেডিসিন সেন্টার', $bank, 'Panchlaish', ['01857529998'], 'ChIJ1UbcN5vYrDARgb-PYp5vIgk', false, false],
            ['Karnaphuli Blood Bank & Thalassemia Centre', 'কর্ণফুলী ব্লাড ব্যাংক অ্যান্ড থ্যালাসেমিয়া সেন্টার', $bank, 'Epic Divine, 19 K B Fazlul Kader Road', ['01632811110'], 'ChIJgQoJ2PTZrDARN1L_mpB86yc', false, false],
            ['National Blood Bank & Transfusion Centre', 'ন্যাশনাল ব্লাড ব্যাংক অ্যান্ড ট্রান্সফিউশন সেন্টার', $bank, '37 Mirzapul Road', ['01805423677'], 'ChIJRS3-QQAnrTARatzY2skuVzM', false, false],
            ['Life Save Blood Bank & Transfusion Centre', 'লাইফ সেভ ব্লাড ব্যাংক অ্যান্ড ট্রান্সফিউশন সেন্টার', $bank, '1284/A O.R. Nizam Road', ['01712599232'], 'ChIJOxbnAQDZrDARAB9OoypUkgM', false, false],
            ['Evergreen Blood Bank & Hematology Centre', 'এভারগ্রিন ব্লাড ব্যাংক অ্যান্ড হেমাটোলজি সেন্টার', $bank, '1287 O.R. Nizam Road', ['01800070008'], 'ChIJ98avNwDZrDARcX7M83FwLQw', false, false],
            ['CTG Blood Bank', 'সিটিজি ব্লাড ব্যাংক', $bank, '1st Floor, Alankar Shopping Complex', ['01825039650'], 'ChIJxQhtgBrZrDARkfNEvy95DD4', false, false],
            ['Jemison Blood Bank', 'জেমিসন ব্লাড ব্যাংক', $bank, '37 Raja Pukur Lane', ['01788359153'], 'ChIJW2WPs14nrTARQOpE2Um4NbA', false, false],
            ['EPZ Doctor\'s Diagnostic Centre & Blood Bank', 'ইপিজেড ডক্টরস ডায়াগনস্টিক সেন্টার অ্যান্ড ব্লাড ব্যাংক', $bank, 'M A Aziz Road, EPZ', ['01336819923'], 'ChIJzee6RwDfrDARSTcX7v8wNZA', false, false],

            // ---- Volunteer blood groups ----
            ['Sandhani, Chattogram Medical College Unit', 'সন্ধানী, চট্টগ্রাম মেডিকেল কলেজ ইউনিট', $org, 'Chattogram Medical College, Panchlaish', ['031616625'], 'ChIJfZsvu8XZrDARhS0gHJux6aU', false, false],
            ['Karnaphuli Blood Hub', 'কর্ণফুলী ব্লাড হাব', $org, 'Karnaphuli', ['01600169597'], 'ChIJrVVWSXQnrTAREw7LHrlXox4', false, false],
            ['Patenga Blood Donors Club', 'পতেঙ্গা ব্লাড ডোনার্স ক্লাব', $org, 'Mohajon Ghata, CEPZ Gate, Patenga', ['01893101578'], 'ChIJT_oi81berDARKe14kA51Wew', false, false],
            ['Khagaria Blood Bank', 'খাগরিয়া ব্লাড ব্যাংক', $org, null, ['01815328807'], 'ChIJ43UVNZnZrDAR-0s2Nte_8QQ', false, false],

            // ---- Government hospitals in the city ----
            // DGHS facility registry 751 + Google Maps
            ['Chattogram Medical College Hospital', 'চট্টগ্রাম মেডিকেল কলেজ হাসপাতাল', $hosp, 'K B Fazlul Kader Road, Panchlaish', ['01701248092', '0241356220', '02333360179'], 'ChIJxzeUpYLYrDARQdd9wf2Snfk', true, true],
            // DGHS facility registry 748 + Google Maps
            ['Chattogram General Hospital', 'চট্টগ্রাম জেনারেল হাসপাতাল', $hosp, 'Andarkilla', ['01701248197', '01872902555', '031616786'], 'ChIJu0Vo8lsnrTARu3h2ckTgajQ', true, true],

            // ---- Private and trust hospitals in the city ----
            // cmoshbd.org (own site: hotline, 24/7, has a blood bank) + Google Maps
            ['Chattogram Maa-O-Shishu Hospital', 'চট্টগ্রাম মা ও শিশু হাসপাতাল', $hosp, 'Agrabad', ['09610800999', '02333311432', '02333320063'], 'ChIJpfSwODPfrDARxxqah38fouw', true, true],
            // evercarebd.com/en/chattogram (own site) + Google Maps; 24-hour blood bank per its own page
            ['Evercare Hospital Chattogram', 'এভারকেয়ার হাসপাতাল চট্টগ্রাম', $hosp, 'Kuwaish Road, Ananya R/A', ['10663', '09610804001', '01313779966'], 'ChIJYZop5oInrTARDEM5Y8a0nUU', true, true],
            // aihlbd.org/contact-us (own site)
            ['Apollo Imperial Hospitals', 'অ্যাপোলো ইম্পেরিয়াল হাসপাতাল', $hosp, '2158/A Zakir Hossain Road, Khulshi', ['09610833833', '01886911911'], null, true, true],
            // parkview.com.bd (own site) + Google Maps
            ['Parkview Hospital', 'পার্কভিউ হাসপাতাল', $hosp, '94/103 Katalganj Road, Panchlaish', ['09610818888'], 'ChIJw0AkaXwnrTARk64NjSmp6Ns', false, true],
            // facebook.com/maxhospitalbd (own page) + sasthyaseba (open 24/7) + Google Maps
            ['Max Hospital & Diagnostic', 'ম্যাক্স হাসপাতাল অ্যান্ড ডায়াগনস্টিক', $hosp, '35/36 Mehedibag Road, Chawkbazar', ['01713998166', '01713998199'], 'ChIJsdyMxpvYrDARMxOSWkgVtVc', true, true],
            ['Chattogram International Medical College Hospital', 'চট্টগ্রাম ইন্টারন্যাশনাল মেডিকেল কলেজ হাসপাতাল', $hosp, '206/1 Chand Mia Road', ['01861263135'], 'ChIJd1VCh5AnrTARoA3U7c4iICk', false, false],
            ['Southern Medical College Hospital', 'সাউদার্ন মেডিকেল কলেজ হাসপাতাল', $hosp, 'SMC Road, Bayezid', ['0312581982'], 'ChIJK9xS9VjYrDARGbc7nLku-8g', false, false],
            ['Islami Bank Hospital Agrabad', 'ইসলামী ব্যাংক হাসপাতাল, আগ্রাবাদ', $hosp, '3 Sheikh Mujib Road, Agrabad', ['01731253990'], 'ChIJDy7HZzXfrDARqc_yPVbS_WE', false, false],
            ['National Hospital Chattogram', 'ন্যাশনাল হাসপাতাল চট্টগ্রাম', $hosp, '14/15 Mehedibag', ['01827402322'], 'ChIJO1BMyJvYrDARkf-NPWKwlQs', false, false],
            ['Chattogram Metropolitan Hospital', 'চট্টগ্রাম মেট্রোপলিটন হাসপাতাল', $hosp, 'O.R. Nizam Road', ['01814651077'], 'ChIJizfHy5rYrDAR1Ppe42wyuiw', false, false],
            ['CSCR Hospital & Diagnostic Center', 'সিএসসিআর হাসপাতাল অ্যান্ড ডায়াগনস্টিক সেন্টার', $hosp, '1675/A O.R. Nizam Road', ['01887656565'], 'ChIJV3OKT4PYrDARQ8o2sOtEYO4', false, false],
            ['Chattogram Diabetic General Hospital', 'চট্টগ্রাম ডায়াবেটিক জেনারেল হাসপাতাল', $hosp, 'Zakir Hossain Road', ['01844041140'], 'ChIJKc2onfrYrDARycpj-q2DZZw', false, false],
            ['Delta Health Care Chattogram', 'ডেল্টা হেলথ কেয়ার চট্টগ্রাম', $hosp, '28 Mirzapul Road', ['01841906090'], 'ChIJhy1q1H0nrTARteOc-nS7770', false, false],
            ['Shajinaz Hospital', 'সাজিনাজ হাসপাতাল', $hosp, 'Arefin Nagar, Bayezid Link Road', ['01886338811'], 'ChIJ4xH1ttTZrDAR9pwEx0TgeMk', false, false],
            ['Surgiscope Hospital Unit 1', 'সার্জিস্কোপ হাসপাতাল ইউনিট ১', $hosp, 'Medical Road, Panchlaish', ['02333337081'], 'ChIJtTM3eU3erDARGgXFCIvdQb4', false, false],
            ['Surgiscope Hospital Unit 2', 'সার্জিস্কোপ হাসপাতাল ইউনিট ২', $hosp, '80 Panchlaish Road', ['01821533666'], 'ChIJ3_atSHsnrTAR929pVEFkzAs', false, false],
            ['People\'s Hospital', 'পিপলস হাসপাতাল', $hosp, '94 K B Fazlul Kader Road', ['09606998883'], 'ChIJr9o6qHwnrTAR02UMamos8Cw', false, false],
            ['Peace Park Hospital', 'পিস পার্ক হাসপাতাল', $hosp, '50/C K B Fazlul Kader Road, CMCH East Gate', ['01313229988'], 'ChIJ_WIoJwAnrTARdckIky0-ivU', false, false],
            ['Lancet Hospital', 'ল্যানসেট হাসপাতাল', $hosp, '106/E K B Fazlul Kader Road', ['01690131300'], 'ChIJ80d254LYrDARMmil2c8q18o', false, false],
            ['Chevron Specialized Hospital', 'শেভরন স্পেশালাইজড হাসপাতাল', $hosp, '12 O.R. Nizam Road', ['01755666999'], 'ChIJh9s768PZrDARHDmf_q3qRbk', false, false],
            ['Chittagong Specialized Treatment & Trauma Center', 'চট্টগ্রাম স্পেশালাইজড ট্রিটমেন্ট অ্যান্ড ট্রমা সেন্টার', $hosp, '100 Hill View Road', ['01976278222'], 'ChIJxQjO-YLYrDARiejYp9fkazU', false, false],
            ['Chittagong Health Point Hospital', 'চিটাগং হেলথ পয়েন্ট হাসপাতাল', $hosp, '1501 O.R. Nizam Road', ['01879444222'], 'ChIJK7doq4TYrDAR05sRZ_woR2A', false, false],
            ['Central City Hospital & Diagnostic', 'সেন্ট্রাল সিটি হাসপাতাল অ্যান্ড ডায়াগনস্টিক', $hosp, '1284/A O.R. Nizam Road', ['01847166666'], 'ChIJaRiqr3wnrTAR5jOxtUhVTPI', false, false],
            ['Royal Hospital', 'রয়্যাল হাসপাতাল', $hosp, 'O.R. Nizam Road', ['01826668509'], 'ChIJ96avMoXYrDAR9blJMKYoZ7Q', false, false],
            ['Al Amin Hospital', 'আল আমিন হাসপাতাল', $hosp, 'Zakir Hossain Road', ['01999933364'], 'ChIJfwwOngXZrDARjYz6ZTrhXVU', false, false],
            ['Lions General Hospital', 'লায়ন্স জেনারেল হাসপাতাল', $hosp, 'Zakir Hossain Road', ['01511624052'], 'ChIJC2pGwY3YrDARXvUmUwIFqt8', false, false],
            ['Nagorik Hospital', 'নাগরিক হাসপাতাল', $hosp, 'Oxygen Moor, Bangabandhu Avenue', ['01890164477'], 'ChIJlySSAnjZrDAR0sqZpXjhktQ', false, false],
            ['Mother and Child Care Hospital', 'মাদার অ্যান্ড চাইল্ড কেয়ার হাসপাতাল', $hosp, 'M K Plaza', ['01836216014'], 'ChIJGU99GirZrDARRSNjJpfLKD0', false, false],
            ['Memon Maternity Hospital', 'মেমন মাতৃসদন হাসপাতাল', $hosp, '55 Strand Road', ['031617169'], 'ChIJJ3XiJlYnrTARnsoLyaZbltg', false, false],
            ['Chattogram EPZ Hospital', 'চট্টগ্রাম ইপিজেড হাসপাতাল', $hosp, 'CEPZ Road 1', ['01784991511'], 'ChIJxw-oRwDfrDARqg8yVbaizsw', false, false],
        ];
    }
}
