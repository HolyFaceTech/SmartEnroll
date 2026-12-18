<?php

use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('sidebar.admin', function ($user) {
    return $user->role === 'admin';
});

Broadcast::channel('sidebar.registrar', function ($user) {
    return in_array($user->role, ['head', 'staff'], true);
});
