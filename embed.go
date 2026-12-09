package starter

import (
	"embed"
	"io/fs"
)

//go:embed all:ui/dist
var uiDistEmbed embed.FS

// UIDistFS returns the embedded Vite-built ESM micro-frontend bundle (ui/dist).
func UIDistFS() fs.FS {
	sub, err := fs.Sub(uiDistEmbed, "ui/dist")
	if err != nil {
		return nil
	}
	return sub
}
