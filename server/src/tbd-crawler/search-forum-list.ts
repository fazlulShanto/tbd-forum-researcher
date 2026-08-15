import axios from "axios"
import fs from "fs/promises"
const response = await axios.post(
  "https://www.torrentbd.net/ajsearch.php",
  new URLSearchParams({
    page: "1",
    kuddus_searchkey: "bldc",
    kuddus_searchtype: "forums",
    "searchParams[sortBy]": "",
    "searchParams[secondary_filters_extended]": "",
  }),
  {
    headers: {
      accept: "*/*",
      "accept-language": "en-US,en;q=0.9,bn;q=0.8,zh-CN;q=0.7,zh;q=0.6",
      "cache-control": "no-cache",
      "content-type": "application/x-www-form-urlencoded; charset=UTF-8",
      origin: "https://www.torrentbd.net",
      pragma: "no-cache",
      priority: "u=1, i",
      referer:
        "https://www.torrentbd.net/forums.php?action=viewtopic&topicid=93040",
      "sec-ch-ua":
        '"Not=A?Brand";v="99", "Google Chrome";v="151", "Chromium";v="151"',
      "sec-ch-ua-arch": '"x86"',
      "sec-ch-ua-bitness": '"64"',
      "sec-ch-ua-full-version": '"151.0.7922.138"',
      "sec-ch-ua-full-version-list":
        '"Not=A?Brand";v="99.0.0.0", "Google Chrome";v="151.0.7922.138", "Chromium";v="151.0.7922.138"',
      "sec-ch-ua-mobile": "?0",
      "sec-ch-ua-model": '""',
      "sec-ch-ua-platform": '"Windows"',
      "sec-ch-ua-platform-version": '"19.0.0"',
      "sec-fetch-dest": "empty",
      "sec-fetch-mode": "cors",
      "sec-fetch-site": "same-origin",
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36",
      "x-requested-with": "XMLHttpRequest",
      cookie:
        "ufp=cc6b930a83e976096788e3834bf94f02f0cb55e4e95ee1e3dc15a4516e4dd2f2f4f6de7ee70d5e22; forums__perpage_posts=75; forums__hide_signatures=1; forums__hide_avatars=1; user=75c924930057a2a1520e; x_auth=d009de95cc479c408a4eae2002969c9a09ecf66d6b1b1ccf6dbd27f2f32e4f8bbb273f7ad25fce00afe84b3d53f8ea8e4fc12da6abf32646007afe477b883574bed8cb2d85f7380ddb83f79e186fd016570ed7d6c37049a91ca213e9789e180b9503497f23e7f06f415be322d7a5f54f732ee0efa1f0ff7e9b6e2ccf206893a721af97bc50b914d8d0ae67a684e1fd0a4d331322a7b95fff2e51f6da1dd4b687; hideExclusives=1; taf_token=46ad26ef0ebae88dd679f713c7db7f37; ts_argon=bf40042ed701717bfc524198aff20ad132aff62564c83208821fe56faa942a455399e1a62e1701d46a5502d0b5c200415373af4b6b4379afc48917d580fba146a1f39f683a416f3eb97aba2162944167b385974341244f4fd4b71a0066f2fd10f8662170b16e12d3e69433457bbbdbfba29391bc36949bface94eec47d214e66454766b88f2eef8adfac29904b5b865c8299f5c82d6f23; cf_clearance=gFrv9DZqYR7Gdqq5Ed5TcQt8x_zin7JS.g.2ml_4KaE-1786812093-1.2.1.1-5hxUJHxGCwIR888Bc3a.eUNixv3tzTPXHs5XmMs4cYE9JfZfDNpNfN4orInl3AiByQUfxqnlztFEQvOsj4FmgMkJDxv5PcD0S3snlAwi_hUvB4ERD0N2OxL0.PZ94kzfMEDE1jHLgy01Utzr6y2J91FD6Wf2lCmWPbgUwDMnWfSHNxm7xIEO09myPTP1J7.Rq8KbpYp6gspRro0OdwihWIQsC6tE9DvjmQ_OP3LBZ713Io_Cv35TjWdYbAFi.P59XCOHY3NRd2oe_ltZQjMQ990U_yYSVg2KL7Qqr3BJY6y5OTJNEi4CjMuq1QW33qzAWECLsPhJfrmhzPe0hBPOma_48B3PZjZStlLGBLBdz6rLE7JKaynRcHIeQBT41PwQyyM9u6J7_OxJGiVCUFMwS3NjtfxCamKUWNc3idDkwnKV3b79gS4FEPjRkR8JtChAs57_hNVdnFceHPt7ATjs8Q",
    },
  }
)

fs.writeFile("./test/fixtures/forum-search.html", response.data, {
  encoding: "utf8",
})
