# Changelog

## 1.0.0 (2026-12-22)


### Features

* allocation rule criteria ([#44](https://github.com/heryTz/walletko/issues/44)) ([668be6d](https://github.com/heryTz/walletko/commit/668be6dd2f9164606e34965c262a36cbae0e1759))
* allow disabling sign-up via DISABLE_SIGNUP env ([#17](https://github.com/heryTz/walletko/issues/17)) ([92b09da](https://github.com/heryTz/walletko/commit/92b09dad32abd25a05d345bbb14783f5f9004891))
* autocomplete transaction names and prefill tags ([#11](https://github.com/heryTz/walletko/issues/11)) ([228e604](https://github.com/heryTz/walletko/commit/228e6040655d4f2e6f2a7a841774a599b2421557))
* redesign the transactions filter bar with multiselect filters and grouped chips ([#35](https://github.com/heryTz/walletko/issues/35)) ([4fbd88b](https://github.com/heryTz/walletko/commit/4fbd88b701192f1f492ed95df95cd2289310caa8)), refs [#33](https://github.com/heryTz/walletko/issues/33)
* replace the split with an allocation rule pipe ([#43](https://github.com/heryTz/walletko/issues/43)) ([88364ff](https://github.com/heryTz/walletko/commit/88364fff91846e058cf7d39f8be2398b0d4ef1f4))
* run drizzle migrations on walletko container start ([#6](https://github.com/heryTz/walletko/issues/6)) ([4c0c390](https://github.com/heryTz/walletko/commit/4c0c39015009dc4dfc03cf893679cf541e3fd701))
* show exact amounts with decimals via a Money component ([#8](https://github.com/heryTz/walletko/issues/8)) ([5c49b88](https://github.com/heryTz/walletko/commit/5c49b88dee066ba4270eea88e87892fb31d23bb6))
* show total balance in the app chrome ([#13](https://github.com/heryTz/walletko/issues/13)) ([2e1093f](https://github.com/heryTz/walletko/commit/2e1093f77e9e85b4b5349114bc28d76ccb9b2230))
* simplify the allocation rule dialog and reorder with drag and drop ([#45](https://github.com/heryTz/walletko/issues/45)) ([c2ae334](https://github.com/heryTz/walletko/commit/c2ae33463753a3e7871c29faa624622fcba11a0d))
* stream the transaction list behind a skeleton instead of blocking the route ([#32](https://github.com/heryTz/walletko/issues/32)) ([5e70e16](https://github.com/heryTz/walletko/commit/5e70e16d57d0639a97a5b4b2aa46b6d91762ae31))
* walletko personal finance app with release-please pipeline ([#1](https://github.com/heryTz/walletko/issues/1)) ([c506fb4](https://github.com/heryTz/walletko/commit/c506fb4812e39c64e1842f392e227f7bd4b9d86d))


### Bug Fixes

* allow pots to be allocated 0% ([#18](https://github.com/heryTz/walletko/issues/18)) ([d57a9a8](https://github.com/heryTz/walletko/commit/d57a9a83edd9a1f12b9aa1d6a15f7783ac7e9696))
* drop hardcoded v prefix from about page version ([#10](https://github.com/heryTz/walletko/issues/10)) ([6da2644](https://github.com/heryTz/walletko/commit/6da264411451dc4bf602f16b871cfdf974e27daf))
* give the default pot everything left after allocation ([#37](https://github.com/heryTz/walletko/issues/37)) ([#42](https://github.com/heryTz/walletko/issues/42)) ([c926849](https://github.com/heryTz/walletko/commit/c92684960852c085a3638b7afa9a7a99fb23f6cd))
* humanize negative amounts instead of showing raw values ([#9](https://github.com/heryTz/walletko/issues/9)) ([0203279](https://github.com/heryTz/walletko/commit/0203279f842dcb2980addec9b98b69e83379f096))
* keep typed decimals in the amount field ([#12](https://github.com/heryTz/walletko/issues/12)) ([b23600c](https://github.com/heryTz/walletko/commit/b23600c311ba11f678731873674fd10c2b28f044))
* persist the saved view's own updatedAt ([#28](https://github.com/heryTz/walletko/issues/28)) ([065e4ce](https://github.com/heryTz/walletko/commit/065e4ce011c2fb9f79d60da37ba79b982776e0ef)), refs [#24](https://github.com/heryTz/walletko/issues/24)
* raise page FAB above bottom chrome ([#15](https://github.com/heryTz/walletko/issues/15)) ([d678b3c](https://github.com/heryTz/walletko/commit/d678b3ca1e9b6aa648a61ee3a30d2467385f1757))
* scope expense tag replacement to the owner's transaction ([#27](https://github.com/heryTz/walletko/issues/27)) ([94e4780](https://github.com/heryTz/walletko/commit/94e47809732174f23bae570ab24eedbe868d3f9a))
* scope income tag replacement to the owner's transaction ([#25](https://github.com/heryTz/walletko/issues/25)) ([b4ba215](https://github.com/heryTz/walletko/commit/b4ba215c3bdf8eeb2432106f7ee3d3f2a38e997b))
* update the expense total while typing amounts ([#48](https://github.com/heryTz/walletko/issues/48)) ([06afca4](https://github.com/heryTz/walletko/commit/06afca4b735588ff2455c77f2e937943a28e11fa)), refs [#47](https://github.com/heryTz/walletko/issues/47)
* use base text size in command input ([#16](https://github.com/heryTz/walletko/issues/16)) ([d811d16](https://github.com/heryTz/walletko/commit/d811d16b97632d505d36528b059bd457d4d6ac66))
* widen walletko amount columns to bigint ([#7](https://github.com/heryTz/walletko/issues/7)) ([0bebdad](https://github.com/heryTz/walletko/commit/0bebdad7742adf26eaa296451bb62e2c513ccffd))


### Performance

* cache the session instead of a server round trip on every navigation ([#36](https://github.com/heryTz/walletko/issues/36)) ([66abb24](https://github.com/heryTz/walletko/commit/66abb24b2d34c97fcb33aaa0ec954f5c689339a9)), refs [#34](https://github.com/heryTz/walletko/issues/34)


### Refactors

* handle money as integer cents end to end ([#46](https://github.com/heryTz/walletko/issues/46)) ([27d6ec3](https://github.com/heryTz/walletko/commit/27d6ec3c95b61b145bc46f757dcb17ece7a15a1c))
* route tag, saved-view and user repository writes through the unit of work ([#29](https://github.com/heryTz/walletko/issues/29)) ([6404045](https://github.com/heryTz/walletko/commit/64040450b348e81c46da16c5954c6b664aad18ff)), refs [#23](https://github.com/heryTz/walletko/issues/23)
