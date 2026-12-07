.PHONY: lint proto-lint test push

proto-lint:
	buf lint

lint: proto-lint
	ntr lint .

test:
	opa test -v policies/

push: lint test
	ntr push .
