package system.authz_test

import data.system.authz

test_allows_editing_active_item if {
	count(authz.deny) == 0 with input as {
		"phase": "resource",
		"rpc": {"required_permission": "starter.items.write"},
		"resource": {"attrs": {"status": "ACTIVE"}},
	}
}

test_denies_editing_archived_item if {
	count(authz.deny) > 0 with input as {
		"phase": "resource",
		"rpc": {"required_permission": "starter.items.write"},
		"resource": {"attrs": {"status": "ARCHIVED"}},
	}
}
