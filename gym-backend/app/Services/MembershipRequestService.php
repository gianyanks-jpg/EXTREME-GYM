<?php

namespace App\Services;

use App\Models\Membership;
use App\Models\MembershipPackage;
use App\Models\MembershipRequest;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class MembershipRequestService
{
    public function create(
        User $user,
        MembershipPackage $package,
        string $paymentMethod,
        ?UploadedFile $paymentProof,
        string $requestType = 'registration',
        ?Membership $currentMembership = null
    ): MembershipRequest {
        $proofPath = $paymentProof?->store('payment-proofs', 'local');

        try {
            return DB::transaction(function () use ($user, $package, $paymentMethod, $proofPath, $requestType, $currentMembership) {
                User::query()->whereKey($user->id)->lockForUpdate()->firstOrFail();

                $hasPendingRequest = MembershipRequest::query()
                    ->where('user_id', $user->id)
                    ->whereIn('status', ['pending', 'pending_cash'])
                    ->exists();

                if ($hasPendingRequest) {
                    throw ValidationException::withMessages([
                        'package_id' => ['Anda sudah memiliki pengajuan membership yang menunggu verifikasi.'],
                    ]);
                }

                return MembershipRequest::create([
                    'user_id' => $user->id,
                    'package_id' => $package->id,
                    'current_membership_id' => $currentMembership?->id,
                    'package_price' => $package->package_type === 'gym_only' ? 0 : $package->price,
                    'request_type' => $requestType,
                    'payment_method' => $paymentMethod,
                    'registration_fee' => MembershipRequest::feeForRequestType($requestType),
                    'payment_proof_path' => $proofPath,
                    'status' => $paymentMethod === 'cash' ? 'pending_cash' : 'pending',
                    'submitted_at' => now(),
                ]);
            });
        } catch (Throwable $exception) {
            if ($proofPath) {
                Storage::disk('local')->delete($proofPath);
            }

            throw $exception;
        }
    }
}
