<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SeededAdminLoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeded_admin_can_log_in_with_the_demo_credentials(): void
    {
        $this->seed();

        $login = $this->postJson('/api/auth/login', [
            'email' => 'admin@gym.local',
            'password' => 'password',
        ])
            ->assertOk()
            ->assertJsonPath('user.email', 'admin@gym.local')
            ->assertJsonPath('user.role', 'admin')
            ->assertJsonStructure(['token']);

        $this->withToken($login->json('token'))
            ->postJson('/api/auth/logout')
            ->assertOk();
    }
}
