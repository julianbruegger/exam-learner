<?php
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => true]);
session_start();
session_destroy();
header('Content-Type: application/json');
echo json_encode(['ok' => true]);
