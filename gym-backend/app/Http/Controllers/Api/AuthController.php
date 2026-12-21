<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MembershipPackage;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use App\Services\MembershipRequestService;
use App\Services\PhoneNumberNormalizer;

class AuthController extends Controller
{
    public function register(
        Request $request,
        PhoneNumberNormalizer $phoneNormalizer,
        MembershipRequestService $membershipRequests
    ): JsonResponse
    {
        $request->merge([
            'email' => Str::lower(trim((string) $request->input('email'))),
            'phone' => $phoneNormalizer->normalize((string) $request->input('phone')),
        ]);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['required', 'string', 'max:20', 'unique:users,phone'],
            'password' => ['required', 'confirmed', Password::min(8)],
            'package_id' => ['required', 'integer', 'exists:membership_packages,id'],
            'class_category' => ['nullable', Rule::in(['Boxing', 'Kickboxing', 'Pilates'])],
            'payment_method' => ['required', Rule::in(['transfer', 'cash'])],
            'payment_proof' => ['nullable', 'required_if:payment_method,transfer', 'image', 'mimes:jpg,jpeg,png', 'max:2048'],
        ]);

        $package = MembershipPackage::query()
            ->whereKey($validated['package_id'])
            ->where('is_active', true)
            ->first();

        if (! $package) {
            throw ValidationException::withMessages([
                'package_id' => ['Paket tidak tersedia. Silakan pilih paket aktif.'],
            ]);
        }

        if ($package->package_type === 'class' && (float) $package->price <= 0) {
            throw ValidationException::withMessages([
                'package_id' => ['Harga paket kelas belum ditentukan. Silakan pilih paket lain.'],
            ]);
        }

        if ($package->package_type === 'class' && $validated['class_category'] !== $package->class_category) {
            throw ValidationException::withMessages([
                'class_category' => ['Kategori kelas tidak sesuai dengan paket yang dipilih.'],
            ]);
        }

        if ($package->package_type === 'gym_only' && ! empty($validated['class_category'])) {
            throw ValidationException::withMessages([
                'class_category' => ['Paket Gym Reguler tidak menerima kategori kelas.'],
            ]);
        }

        [$user, $membershipRequest] = DB::transaction(function () use ($validated, $request, $package, $membershipRequests) {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'],
                'password' => $validated['password'],
                'role' => 'member',
                'is_active' => true,
            ]);

            $membershipRequest = $membershipRequests->create(
                $user,
                $package,
                $validated['payment_method'],
                $request->file('payment_proof')
            );

            return [$user, $membershipRequest];
        });

        $token = $user->createToken('gym-web')->plainTextToken;

        return response()->json([
            'message' => 'Pendaftaran berhasil dan menunggu verifikasi Admin.',
            'token' => $token,
            'user' => $user,
            'membership_request' => $membershipRequest,
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Email atau password tidak valid.'],
            ]);
        }

        if (! $user->is_active) {
            return response()->json([
                'message' => 'Akun Anda tidak aktif.',
            ], 403);
        }

        $token = $user->createToken('gym-web')->plainTextToken;

        return response()->json([
            'message' => 'Login berhasil.',
            'token' => $token,
            'user' => $user,
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $request->user()]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logout berhasil.']);
    }
}
