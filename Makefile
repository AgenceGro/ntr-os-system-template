.PHONY: lint proto-lint build test dev push

proto-lint:
	buf lint

lint: proto-lint
	ntr lint .

build:
	go build ./...

test:
	go test -race ./...
	opa test -v policies/

dev:
	ntr dev up .

push: lint test
	ntr push .
