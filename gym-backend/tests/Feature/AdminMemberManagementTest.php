<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\Membership;
use App\Models\MembershipPackage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminMemberManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_list_and_change_member_account_status(): void
    {
        $admin = $this->createUser('admin');
        Sanctum::actingAs($admin);

        $this->postJson('/api/admin/members', [
            'name' => 'Member Baru',
            'email' => '  MEMBER@GYM.LOCAL ',
            'phone' => '081234567890',
            'password' => 'password-123',
            'password_confirmation' => 'password-123',
        ])
            ->assertCreated()
            ->assertJsonPath('member.role', 'member')
            ->assertJsonMissingPath('member.password');

        $member = User::query()->where('email', 'member@gym.local')->firstOrFail();
        $this->assertSame('6281234567890', $member->phone);

        $this->getJson('/api/admin/members')
            ->assertOk()
            ->assertJsonPath('members.0.name', 'Member Baru')
            ->assertJsonPath('members.0.is_active', true);

        $this->patchJson("/api/admin/members/{$member->id}/active", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('member.is_active', false);
        $this->assertDatabaseHas('users', ['id' => $member->id, 'is_active' => false]);
    }

    public function test_admin_can_delete_member_without_history(): void
    {
        Sanctum::actingAs($this->createUser('admin'));
        $member = $this->createUser('member');

        $this->deleteJson("/api/admin/members/{$member->id}")
            ->assertOk();

        $this->assertDatabaseMissing('users', ['id' => $member->id]);
    }

    public function test_member_list_includes_the_latest_membership(): void
    {
        Sanctum::actingAs($this->createUser('admin'));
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
            'start_date' => today()->subDays(60),
            'end_date' => today()->subDays(30),
            'status' => 'expired',
            'qr_token' => 'old-membership-qr',
        ]);
        Membership::create([
            'user_id' => $member->id,
            'package_id' => $package->id,
            'start_date' => today(),
            'end_date' => today()->addDays(30),
            'status' => 'active',
            'qr_token' => 'current-membership-qr',
        ]);

        $this->getJson('/api/admin/members')
            ->assertOk()
            ->assertJsonPath('members.0.memberships_count', 2)
            ->assertJsonPath('members.0.latest_membership.status', 'active')
            ->assertJsonPath('members.0.latest_membership.package.name', 'Gym Reguler');
    }

    public function test_member_with_history_cannot_be_deleted(): void
    {
        Sanctum::actingAs($this->createUser('admin'));
        $member = $this->createUser('member');
        Attendance::create([
            'user_id' => $member->id,
            'attendance_type' => 'gym',
            'checked_in_at' => now(),
        ]);

        $this->deleteJson("/api/admin/members/{$member->id}")
            ->assertConflict()
            ->assertJsonPath('message', 'Member memiliki riwayat membership atau transaksi dan tidak dapat dihapus. Nonaktifkan akun untuk mempertahankan riwayat.');

        $this->assertDatabaseHas('users', ['id' => $member->id]);
    }

    public function test_non_admin_cannot_manage_members(): void
    {
        Sanctum::actingAs($this->createUser('coach'));

        $this->getJson('/api/admin/members')->assertForbidden();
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
