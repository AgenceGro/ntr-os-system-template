package system.authz

# Custom System-level ABAC rules evaluated alongside NTR-OS Core base.rego inside ntr-pdp.
# Add `deny contains reason if { ... }` rules here to restrict access based on resource
# attributes without weakening Core guardrails.
#
# Example:
# deny contains "archived records cannot be modified" if {
# 	input.phase == "resource"
# 	input.rpc.required_permission == "starter.write"
# 	input.resource.attrs.status == "ARCHIVED"
# }
