<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Membership;
use App\Models\MembershipPackage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PricingRulesTest extends TestCase
{
    use RefreshDatabase;

    public function test_gym_member_check_in_records_the_fixed_visit_charge(): void
    {
        config(['gym.gym_member_visit_fee' => 15000]);
        $admin = $this->createUser('admin');
        $member = $this->createUser('member');
        $package = MembershipPackage::create([
            'name' => 'Gym Reguler',
            'package_type' => 'gym_only',
            'duration_days' => 30,
            'price' => 0,
            'is_active' => true,
        ]);
        Membership::create([
            'user_id' => $member->id,
            'package_id' => $package->id,
            'start_date' => today(),
            'end_date' => today()->addDays(30),
            'status' => 'active',
            'qr_token' => 'gym-member-qr',
        ]);

        Sanctum::actingAs($admin);
        $this->postJson('/api/admin/scanner/check-in', ['qr_token' => 'gym-member-qr'])
            ->assertOk()
            ->assertJsonPath('amount_charged', 15000);

        $this->assertDatabaseHas('attendances', [
            'user_id' => $member->id,
            'attendance_type' => 'gym',
            'amount' => 15000,
        ]);
        $this->assertDatabaseHas('transactions', [
            'user_id' => $member->id,
            'category' => 'member_gym_visit',
            'amount' => 15000,
            'payment_method' => 'cash',
            'status' => 'paid',
        ]);
    }

    public function test_second_gym_member_scan_records_check_out(): void
    {
        config(['gym.gym_member_visit_fee' => 15000]);
        $admin = $this->createUser('admin');
        $member = $this->createUser('member');
        $package = MembershipPackage::create([
            'name' => 'Gym Reguler',
            'package_type' => 'gym_only',
            'duration_days' => 30,
            'price' => 0,
            'is_active' => true,
        ]);
        Membership::create([
            'user_id' => $member->id,
            'package_id' => $package->id,
            'start_date' => today(),
            'end_date' => today()->addDays(30),
            'status' => 'active',
            'qr_token' => 'checkout-member-qr',
        ]);

        Sanctum::actingAs($admin);
        $this->postJson('/api/admin/scanner/check-in', ['qr_token' => 'checkout-member-qr'])
            ->assertOk()
            ->assertJsonPath('status', 'checked_in');

        $this->postJson('/api/admin/scanner/check-in', ['qr_token' => 'checkout-member-qr'])
            ->assertOk()
            ->assertJsonPath('status', 'checked_out')
            ->assertJsonPath('message', 'Check-out berhasil.');

        $this->assertDatabaseHas('attendances', [
            'user_id' => $member->id,
            'attendance_type' => 'gym',
        ]);
        $attendance = Attendance::query()
            ->where('user_id', $member->id)
            ->latest('checked_in_at')
            ->firstOrFail();
        $this->assertNotNull($attendance->checked_out_at);
    }

    public function test_walk_in_check_in_uses_the_configured_fixed_fee(): void
    {
        config(['gym.walk_in_default_price' => 20000]);
        Sanctum::actingAs($this->createUser('admin'));

        $this->postJson('/api/admin/scanner/walk-ins', ['guest_name' => 'Walk-in'])
            ->assertCreated();

        $this->assertDatabaseHas('attendances', [
            'guest_name' => 'Walk-in',
            'attendance_type' => 'walk_in',
            'amount' => 20000,
        ]);
        $this->assertDatabaseHas('transactions', [
            'category' => 'walk_in',
            'amount' => 20000,
            'status' => 'paid',
        ]);
    }

    public function test_admin_and_pilates_coach_can_set_the_pilates_price(): void
    {
        $admin = $this->createUser('admin');
        $coach = $this->createUser('coach');
        $coach->coachCategories()->create(['class_category' => 'Pilates']);
        $package = MembershipPackage::create([
            'name' => 'Pilates Bulanan',
            'package_type' => 'class',
            'class_category' => 'Pilates',
            'duration_days' => 30,
            'sessions_count' => null,
            'price' => 0,
            'is_active' => true,
        ]);

        Sanctum::actingAs($admin);
        $this->patchJson("/api/admin/packages/{$package->id}/price", ['price' => 175000])
            ->assertOk();

        Sanctum::actingAs($coach);
        $this->getJson('/api/coach/packages')
            ->assertOk()
            ->assertJsonPath('packages.0.class_category', 'Pilates');
        $this->patchJson("/api/coach/packages/{$package->id}/price", ['price' => 180000])
            ->assertOk();

        $this->assertDatabaseHas('membership_packages', [
            'id' => $package->id,
            'price' => 180000,
        ]);
    }

    public function test_unpriced_pilates_cannot_be_requested_as_a_membership(): void
    {
        $member = $this->createUser('member');
        $package = MembershipPackage::create([
            'name' => 'Pilates Bulanan',
            'package_type' => 'class',
            'class_category' => 'Pilates',
            'duration_days' => 30,
            'price' => 0,
            'is_active' => true,
        ]);

        Sanctum::actingAs($member);
        $this->postJson('/api/member/membership-requests', [
            'package_id' => $package->id,
            'payment_method' => 'cash',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('package_id');
    }

    private function createUser(string $role): User
    {
        static $counter = 0;
        $counter++;

        return User::create([
            'name' => ucfirst($role),
            'email' => "{$role}-{$counter}@gym.local",
            'phone' => '62811100000'.$counter,
            'password' => 'password',
            'role' => $role,
            'is_active' => true,
        ]);
    }
}
