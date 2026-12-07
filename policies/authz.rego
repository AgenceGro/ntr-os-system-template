package system.authz

# Custom System-level ABAC rules evaluated alongside NTR-OS Core base.rego inside ntr-pdp.
# Add deny[reason] rules here to restrict access based on resource attributes without weakening Core guardrails.

deny contains "archived items cannot be modified" if {
	input.phase == "resource"
	input.rpc.required_permission == "starter.items.write"
	input.resource.attrs.status == "ARCHIVED"
}
