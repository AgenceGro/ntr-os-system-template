package system.authz_test

import data.system.authz

test_default_allows_authorized_request if {
	count(object.get(authz, "deny", set())) == 0 with input as {
		"phase": "rpc",
		"rpc": {"required_permission": "starter.read"},
	}
}
