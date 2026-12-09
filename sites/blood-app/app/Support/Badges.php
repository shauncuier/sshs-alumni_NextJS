<?php

namespace App\Support;

final class Badges
{
    /** Donation milestones: [count, Bangla, English]. */
    public const LEVELS = [
        [1, 'প্রথম ফোঁটা', 'First drop'],
        [3, 'জীবনদাতা', 'Life giver'],
        [5, 'রক্তবীর', 'Blood hero'],
        [10, 'মহাবীর', 'Super hero'],
        [25, 'কিংবদন্তি', 'Legend'],
    ];

    /** @return list<array{count: int, bn: string, en: string, earned: bool}> */
    public static function for(int $donations): array
    {
        return array_map(fn ($l) => ['count' => $l[0], 'bn' => $l[1], 'en' => $l[2], 'earned' => $donations >= $l[0]], self::LEVELS);
    }
}
