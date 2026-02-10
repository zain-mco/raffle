<?php
// Simple file-based session/participant API
// Endpoints accept JSON or form-encoded. Responses are JSON.

header('Content-Type: application/json');
header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
	echo json_encode(['ok' => true]);
	exit;
}

$DATA_DIR = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'data';
if (!is_dir($DATA_DIR)) {
	@mkdir($DATA_DIR, 0777, true);
}

// Ensure data directory is writable; otherwise fail with a clear message
if (!is_writable($DATA_DIR)) {
	@chmod($DATA_DIR, 0777);
}
if (!is_writable($DATA_DIR)) {
	http_response_code(500);
	echo json_encode(['ok' => false, 'error' => 'Data directory is not writable: ' . $DATA_DIR]);
	exit;
}

function read_json_body() {
	$raw = file_get_contents('php://input');
	if (!$raw) return [];
	$j = json_decode($raw, true);
	return is_array($j) ? $j : [];
}

function sanitize_session($s) {
	$s = trim($s);
	// allow letters, numbers, dashes, underscores only
	$s = preg_replace('/[^a-zA-Z0-9_-]/', '', $s);
	$s = strtolower($s); // normalize to lowercase so casing doesn't matter
	return substr($s, 0, 64);
}

// Resolve a session file path in a case-insensitive way to support legacy files
function session_file_path($session) {
	global $DATA_DIR;
	$normalized = sanitize_session($session);
	$target = $DATA_DIR . DIRECTORY_SEPARATOR . $normalized . '.json';
	if (file_exists($target)) return $target;
	// Fallback: scan directory for any file that case-insensitively matches
	$dh = @opendir($DATA_DIR);
	if ($dh) {
		while (($file = readdir($dh)) !== false) {
			if (substr($file, -5) === '.json') {
				$name = substr($file, 0, -5);
				if (strtolower($name) === $normalized) {
					closedir($dh);
					return $DATA_DIR . DIRECTORY_SEPARATOR . $file;
				}
			}
		}
		closedir($dh);
	}
	return $target;
}

// Check if a session actually exists on disk
function session_exists($session) {
	$f = session_file_path($session);
	return file_exists($f);
}

function read_session($session) {
	$f = session_file_path($session);
	if (!file_exists($f)) return ['participants' => [], 'createdAt' => time()];
	$raw = file_get_contents($f);
	$data = json_decode($raw, true);
	if (!is_array($data)) $data = ['participants' => [], 'createdAt' => time()];
	if (!isset($data['participants']) || !is_array($data['participants'])) $data['participants'] = [];
	return $data;
}

function write_session($session, $data) {
	$f = session_file_path($session);
	$json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
	$bytes = @file_put_contents($f, $json, LOCK_EX);
	if ($bytes === false) {
		http_response_code(500);
		echo json_encode(['ok' => false, 'error' => 'Failed to write session file: ' . basename($f)]);
		exit;
	}
}

function fail($msg, $code = 400) {
	http_response_code($code);
	echo json_encode(['ok' => false, 'error' => $msg]);
	exit;
}

$input = array_merge($_POST ?? [], $_GET ?? [], read_json_body());
$action = isset($input['action']) ? $input['action'] : '';

if ($action === 'create_session') {
	$session = isset($input['session']) ? sanitize_session($input['session']) : '';
	if ($session === '') fail('session required');
	$data = read_session($session);
	if (!isset($data['createdAt'])) $data['createdAt'] = time();
	write_session($session, $data);
	echo json_encode(['ok' => true, 'session' => $session]);
	exit;
}

if ($action === 'list') {
	$session = isset($input['session']) ? sanitize_session($input['session']) : '';
	if ($session === '') fail('session required');
	if (!session_exists($session)) fail('Round name is wrong. Try again.', 404);
	$data = read_session($session);
	echo json_encode(['ok' => true, 'participants' => $data['participants']]);
	exit;
}

if ($action === 'add_participant') {
	$session = isset($input['session']) ? sanitize_session($input['session']) : '';
	$reg = isset($input['reg_no']) ? trim($input['reg_no']) : '';
	$name = isset($input['full_name']) ? trim($input['full_name']) : '';
	$participant_type = isset($input['participant_type']) ? trim($input['participant_type']) : 'attendee';
	
	if ($session === '' || $name === '') fail('session, full_name required');
	if ($participant_type === 'attendee' && $reg === '') fail('reg_no required for attendees');
	if (!session_exists($session)) fail('Round name is wrong. Try again.', 404);
	
	$data = read_session($session);
	
	// Use name as identifier for non-attendees, reg_no for attendees
	$identifier = ($participant_type === 'attendee') ? $reg : $name;
	
	// prevent duplicates by identifier (case-insensitive)
	$exists = false;
	foreach ($data['participants'] as $p) {
		if (strcasecmp($p['reg_no'], $identifier) === 0) { $exists = true; break; }
	}
	if (!$exists) {
		$data['participants'][] = [
			'reg_no' => $identifier,
			'full_name' => $name,
			'participant_type' => $participant_type,
			'addedAt' => time()
		];
		write_session($session, $data);
	}
	echo json_encode(['ok' => true, 'added' => !$exists]);
	exit;
}

if ($action === 'delete_participant') {
	$session = isset($input['session']) ? sanitize_session($input['session']) : '';
	$reg = isset($input['reg_no']) ? trim($input['reg_no']) : '';
	if ($session === '' || $reg === '') fail('session, reg_no required');
	if (!session_exists($session)) fail('Round name is wrong. Try again.', 404);
	$data = read_session($session);
	$before = count($data['participants']);
	$data['participants'] = array_values(array_filter($data['participants'], function($p) use ($reg) {
		return strcasecmp($p['reg_no'], $reg) !== 0;
	}));
	$after = count($data['participants']);
	write_session($session, $data);
	echo json_encode(['ok' => true, 'deleted' => ($before !== $after)]);
	exit;
}

if ($action === 'close') {
	$session = isset($input['session']) ? sanitize_session($input['session']) : '';
	if ($session === '') fail('session required');
	$f = session_file_path($session);
	if (file_exists($f)) @unlink($f);
	echo json_encode(['ok' => true]);
	exit;
}

fail('unknown action');
