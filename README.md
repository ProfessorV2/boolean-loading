# Boolean loading screen

Static loading screen for the Boolean Garry's Mod server.

Server config:

    sv_loadingurl "https://professorv2.github.io/boolean-loading/?ws=0&steamid=%s&map=%m"

GMod fills in `%s` (the joining player's SteamID64) and `%m` (map) and calls `GameDetails`, `SetStatusChanged`,
`SetFilesTotal`, `SetFilesNeeded` and `DownloadingFile` while the player loads. The player's public Steam name and
avatar come from playerdb.co. Plain ES5 so it also runs in the old Awesomium browser.
