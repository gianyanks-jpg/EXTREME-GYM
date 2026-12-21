<?php

namespace Tests\Unit;

use App\Models\MembershipPackage;
use App\Models\MembershipRequest;
use Tests\TestCase;

class MembershipRequestPricingTest extends TestCase
{
    public function test_new_registration_includes_the_one_time_registration_fee(): void
    {
        config(['gym.registration_fee' => 20000]);
        $request = new MembershipRequest([
            'request_type' => 'registration',
            'registration_fee' => MembershipRequest::feeForRequestType('registration'),
        ]);
        $request->setRelation('package', new MembershipPackage(['price' => '130000.00']));

        $this->assertSame(20000, $request->registrationFee());
        $this->assertSame(150000.0, $request->totalAmount());
    }

    public function test_renewals_and_upgrades_do_not_include_the_registration_fee(): void
    {
        config(['gym.registration_fee' => 20000]);

        foreach (['renewal', 'upgrade'] as $requestType) {
            $request = new MembershipRequest([
                'request_type' => $requestType,
                'registration_fee' => MembershipRequest::feeForRequestType($requestType),
            ]);
            $request->setRelation('package', new MembershipPackage(['price' => '130000.00']));

            $this->assertSame(0, $request->registrationFee());
            $this->assertSame(130000.0, $request->totalAmount());
        }
    }

    public function test_gym_regular_registration_only_charges_the_registration_fee(): void
    {
        config(['gym.registration_fee' => 20000]);
        $request = new MembershipRequest([
            'request_type' => 'registration',
            'package_price' => 0,
            'registration_fee' => MembershipRequest::feeForRequestType('registration'),
        ]);
        $request->setRelation('package', new MembershipPackage([
            'package_type' => 'gym_only',
            'price' => '0.00',
        ]));

        $this->assertSame(20000, $request->registrationFee());
        $this->assertSame(20000.0, $request->totalAmount());
    }

    public function test_pending_request_keeps_the_package_price_seen_when_it_was_submitted(): void
    {
        config(['gym.registration_fee' => 20000]);
        $request = new MembershipRequest([
            'request_type' => 'registration',
            'package_price' => '175000.00',
            'registration_fee' => MembershipRequest::feeForRequestType('registration'),
        ]);
        $request->setRelation('package', new MembershipPackage([
            'package_type' => 'class',
            'price' => '200000.00',
        ]));

        $this->assertSame(195000.0, $request->totalAmount());
    }
}
