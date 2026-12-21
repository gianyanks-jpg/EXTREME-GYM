<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\GymTransaction;
use App\Models\MembershipPackage;
use App\Models\MembershipRequest;
use App\Models\User;
use App\Services\MembershipApprovalService;
use App\Services\PhoneNumberNormalizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class AdminController extends Controller
{
    public function dashboard(): JsonResponse
    {
        return response()->json([
            'stats' => [
                'members' => User::query()->where('role', 'member')->count(),
                'coaches' => User::query()->where('role', 'coach')->count(),
                'active_members' => User::query()
                    ->where('role', 'member')
                    ->whereHas('memberships', fn ($query) => $query
                        ->where('status', 'active')
                        ->whereDate('end_date', '>=', today()))
                    ->count(),
                'pending_approvals' => MembershipRequest::query()->whereIn('status', ['pending', 'pending_cash'])->count(),
                'monthly_revenue' => (float) GymTransaction::query()
                    ->where('status', 'paid')
                    ->whereBetween('occurred_at', [now()->startOfMonth(), now()->endOfMonth()])
                    ->sum('amount'),
            ],
        ]);
    }

    public function approvals(): JsonResponse
    {
        $requests = MembershipRequest::query()
            ->with(['user:id,name,email,phone', 'package:id,name,package_type,class_category,duration_days,sessions_count,price', 'coach:id,name,email'])
            ->whereIn('status', ['pending', 'pending_cash'])
            ->orderBy('submitted_at')
            ->get()
            ->map(function (MembershipRequest $membershipRequest) {
                $membershipRequest->setAttribute(
                    'registration_fee',
                    $membershipRequest->registrationFee()
                );
                $membershipRequest->setAttribute(
                    'payment_proof_url',
                    $membershipRequest->payment_proof_path
                        ? "/admin/approvals/{$membershipRequest->id}/proof"
                        : null
                );

                return $membershipRequest;
            });

        return response()->json(['requests' => $requests]);
    }

    public function paymentProof(MembershipRequest $membershipRequest): BinaryFileResponse
    {
        abort_unless($membershipRequest->payment_proof_path, 404, 'Bukti pembayaran tidak tersedia.');

        $disk = Storage::disk('local');
        abort_unless($disk->exists($membershipRequest->payment_proof_path), 404, 'Bukti pembayaran tidak ditemukan.');

        return response()->file($disk->path($membershipRequest->payment_proof_path));
    }

    public function approve(
        Request $request,
        MembershipRequest $membershipRequest,
        MembershipApprovalService $approvalService
    ): JsonResponse {
        $validated = $request->validate([
            'assigned_coach_id' => ['nullable', 'integer', 'exists:users,id'],
        ]);

        $membership = $approvalService->approve(
            $membershipRequest,
            $request->user(),
            $validated['assigned_coach_id'] ?? null
        );

        return response()->json([
            'message' => 'Pendaftaran disetujui.',
            'membership' => $membership,
        ]);
    }

    public function reject(
        Request $request,
        MembershipRequest $membershipRequest,
        MembershipApprovalService $approvalService
    ): JsonResponse {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        $result = $approvalService->reject($membershipRequest, $request->user(), $validated['reason']);

        return response()->json(['message' => 'Pendaftaran ditolak.', 'request' => $result]);
    }

    public function packages(): JsonResponse
    {
        return response()->json([
            'packages' => MembershipPackage::query()->orderBy('name')->get(),
        ]);
    }

    public function storePackage(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'package_type' => ['required', Rule::in(['gym_only', 'class'])],
            'class_category' => ['nullable', Rule::in(['Boxing', 'Kickboxing', 'Pilates'])],
            'duration_days' => ['required', 'integer', 'min:1', 'max:3650'],
            'sessions_count' => ['nullable', 'integer', 'min:1', 'max:500'],
            'price' => ['required', 'numeric', 'min:0', 'max:9999999999'],
        ]);

        if ($validated['package_type'] === 'class' && (empty($validated['class_category']) || empty($validated['sessions_count']))) {
            throw ValidationException::withMessages([
                'class_category' => ['Paket kelas wajib memiliki kategori dan jumlah sesi.'],
            ]);
        }

        if ($validated['package_type'] === 'gym_only') {
            $validated['class_category'] = null;
            $validated['sessions_count'] = null;
            $validated['price'] = 0;
        }

        $package = MembershipPackage::create($validated + ['is_active' => true]);

        return response()->json(['message' => 'Paket berhasil dibuat.', 'package' => $package], 201);
    }

    public function archivePackage(MembershipPackage $membershipPackage): JsonResponse
    {
        $membershipPackage->update(['is_active' => false]);

        return response()->json(['message' => 'Paket diarsipkan.', 'package' => $membershipPackage->fresh()]);
    }

    public function updatePilatesPrice(Request $request, MembershipPackage $membershipPackage): JsonResponse
    {
        abort_unless(
            $membershipPackage->is_active
                && $membershipPackage->package_type === 'class'
                && $membershipPackage->class_category === 'Pilates',
            404
        );

        $validated = $request->validate([
            'price' => ['required', 'numeric', 'min:1', 'max:9999999999'],
        ]);
        $membershipPackage->update(['price' => $validated['price']]);

        return response()->json([
            'message' => 'Harga Pilates berhasil diperbarui.',
            'package' => $membershipPackage->fresh(),
        ]);
    }

    public function coaches(): JsonResponse
    {
        $coaches = User::query()
            ->where('role', 'coach')
            ->with('coachCategories:id,coach_id,class_category')
            ->withCount(['coachedMemberships as active_members_count' => fn ($query) => $query->where('status', 'active')])
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'phone', 'is_active']);

        return response()->json(['coaches' => $coaches]);
    }

    public function members(): JsonResponse
    {
        $members = User::query()
            ->where('role', 'member')
            ->with(['latestMembership.package:id,name'])
            ->withCount(['memberships as memberships_count'])
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'phone', 'is_active', 'created_at']);

        return response()->json(['members' => $members]);
    }

    public function storeMember(Request $request, PhoneNumberNormalizer $phoneNormalizer): JsonResponse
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
        ]);

        $member = User::create($validated + [
            'role' => 'member',
            'is_active' => true,
        ]);

        return response()->json(['message' => 'Akun member berhasil dibuat.', 'member' => $member], 201);
    }

    public function setMemberActive(Request $request, User $member): JsonResponse
    {
        abort_unless($member->role->value === 'member', 404);
        $validated = $request->validate(['is_active' => ['required', 'boolean']]);
        $member->update(['is_active' => $validated['is_active']]);

        return response()->json(['message' => 'Status member diperbarui.', 'member' => $member->fresh()]);
    }

    public function deleteMember(User $member): JsonResponse
    {
        abort_unless($member->role->value === 'member', 404);

        $hasHistory = $member->memberships()->exists()
            || $member->membershipRequests()->exists()
            || $member->memberSchedules()->exists()
            || Attendance::query()->where('user_id', $member->id)->exists()
            || GymTransaction::query()->where('user_id', $member->id)->exists();

        abort_if($hasHistory, 409, 'Member memiliki riwayat membership atau transaksi dan tidak dapat dihapus. Nonaktifkan akun untuk mempertahankan riwayat.');

        $member->delete();

        return response()->json(['message' => 'Akun member berhasil dihapus.']);
    }

    public function storeCoach(Request $request, PhoneNumberNormalizer $phoneNormalizer): JsonResponse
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
            'class_categories' => ['required', 'array', 'min:1'],
            'class_categories.*' => [Rule::in(['Boxing', 'Kickboxing', 'Pilates'])],
        ]);

        $coach = DB::transaction(function () use ($validated) {
            $coach = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'],
                'password' => $validated['password'],
                'role' => 'coach',
                'is_active' => true,
            ]);

            foreach (array_unique($validated['class_categories']) as $category) {
                $coach->coachCategories()->create(['class_category' => $category]);
            }

            return $coach->load('coachCategories');
        });

        return response()->json(['message' => 'Akun coach berhasil dibuat.', 'coach' => $coach], 201);
    }

    public function setCoachActive(Request $request, User $coach): JsonResponse
    {
        abort_unless($coach->role->value === 'coach', 404);
        $validated = $request->validate(['is_active' => ['required', 'boolean']]);
        $coach->update(['is_active' => $validated['is_active']]);

        return response()->json(['message' => 'Status coach diperbarui.', 'coach' => $coach->fresh()]);
    }

    public function finances(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'category' => ['nullable', Rule::in(['walk_in', 'member_gym', 'member_gym_visit', 'member_class', 'upgrade', 'renewal'])],
        ]);

        $query = GymTransaction::query()
            ->with('user:id,name,email')
            ->where('status', 'paid')
            ->when($validated['from'] ?? null, fn ($query, $from) => $query->whereDate('occurred_at', '>=', $from))
            ->when($validated['to'] ?? null, fn ($query, $to) => $query->whereDate('occurred_at', '<=', $to))
            ->when($validated['category'] ?? null, fn ($query, $category) => $query->where('category', $category));
        $total = (float) (clone $query)->sum('amount');
        $transactions = $query->orderByDesc('occurred_at')->paginate(min(max((int) $request->input('per_page', 25), 1), 100));

        return response()->json([
            'total' => $total,
            'transactions' => $transactions,
        ]);
    }

    public function attendances(Request $request): JsonResponse
    {
        $validated = $request->validate(['date' => ['nullable', 'date']]);
        $date = $validated['date'] ?? today()->toDateString();

        $attendances = Attendance::query()
            ->with(['user:id,name,email', 'membership.package:id,name', 'recorder:id,name'])
            ->whereDate('checked_in_at', $date)
            ->orderByDesc('checked_in_at')
            ->get();

        return response()->json(['attendances' => $attendances]);
    }
}
