<?php
use Site\{Labels, Settings, View};

// Typed as the owner's own time, kept in UTC.
$at = $demo['starts_at'] ?? null;
echo View::field('day', 'Day', $at ? Settings::time($at, 'Y-m-d') : '', ['type' => 'date', 'required' => true]),
    View::field('time', 'Time', $at ? Settings::time($at, 'H:i') : '', ['type' => 'time', 'required' => true]),
    View::field('minutes', 'Minutes', $demo['minutes'] ?? 45, ['type' => 'number', 'min' => 10, 'max' => 600, 'required' => true]),
    View::field('how', 'Where', $demo['how'] ?? 'visit', ['options' => Labels::DEMO_HOW]),
    View::field('place', 'Address or link', $demo['place'] ?? '', ['maxlength' => 200]),
    View::field('person', 'Who does it', $demo['user_id'] ?? $user['id'], ['options' => $people]);
