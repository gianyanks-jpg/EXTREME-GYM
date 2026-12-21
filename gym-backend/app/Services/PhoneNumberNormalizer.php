<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;

class PhoneNumberNormalizer
{
    public function normalize(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';

        if (str_starts_with($digits, '0')) {
            $digits = '62'.substr($digits, 1);
        } elseif (! str_starts_with($digits, '62')) {
            $digits = '62'.$digits;
        }

        if (! preg_match('/^62[0-9]{8,13}$/', $digits)) {
            throw ValidationException::withMessages([
                'phone' => ['Nomor WhatsApp tidak valid. Gunakan format 08… atau +62…'],
            ]);
        }

        return $digits;
    }
}
