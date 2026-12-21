<?php

return [
    'reschedule_cutoff_hours' => (int) env('RESCHEDULE_CUTOFF_HOURS', 4),
    'registration_fee' => 20000,
    'gym_member_visit_fee' => 15000,
    'walk_in_default_price' => (int) env('WALK_IN_DEFAULT_PRICE', 20000),
];
