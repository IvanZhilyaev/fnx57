"""Pair a fresh bot with the owner's private chat for a delivery test."""
import getpass
import json
import re
import secrets
import sys
import urllib.request
import warnings


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None


def main():
    if not sys.stdin.isatty():
        sys.exit("Запустите проверку в личном терминале.")
    warnings.filterwarnings('error',category=getpass.GetPassWarning)
    token=getpass.getpass("Токен нового бота (ввод скрыт): ").strip()
    if not re.fullmatch(r'\d+:[a-zA-Z0-9_-]{20,}',token):
        sys.exit("Проверьте формат токена.")
    opener=urllib.request.build_opener(NoRedirect)
    def call(method,**data):
        req=urllib.request.Request('https://api.telegram.org/bot'+token+'/'+method,
            data=json.dumps(data).encode(),headers={'Content-Type':'application/json'})
        with opener.open(req,timeout=18) as res:
            response=json.load(res)
        if response.get('ok') is not True:
            raise ValueError()
        return response['result']

    group=sys.argv[1:]==["--group"]
    bot=call('getMe')['username']
    if call("getWebhookInfo").get("url"):
        sys.exit("У бота уже работает webhook. Проверка остановлена без изменения настроек.")
    print(("Добавьте в закрытую группу только сотрудников бота @" if group else "Откройте личный чат https://t.me/")+bot)
    check=secrets.token_hex(8)
    command=("/pair@"+bot+" " if group else "/start ")+check
    print("Отправьте команду в нужной группе:" if group else "Отправьте команду боту лично:",command)
    input("После этого нажмите Enter. ")
    messages=[u['message'] for u in call('getUpdates',timeout=2) if 'message' in u]
    match=[m['chat']['id'] for m in messages if m['chat']['type'] in (('group','supergroup') if group else ('private',))
           and m.get('text')==command]
    if len(set(match))!=1:
        sys.exit("Подходящий чат не найден. Повторите проверку.")
    chat=match[0]
    print("ID получателя",chat)
    if input("Отправить тест в указанный чат? Введите ДА: ").strip()!="ДА":
        sys.exit("Отправка отменена.")
    call("sendMessage",chat_id=chat,protect_content=True,parse_mode="HTML",
         text="🔵 <b>ФЕНИКС  /  Проверка связи</b>\n\nУведомления работают. Это тест без заявки и данных клиента.",
         reply_markup={"inline_keyboard":[[{"text":"Демоверсия сайта  ↗","url":"https://ivanzhilyaev.github.io/fnx57/"}]]})
    print("Telegram принял сообщение. ID чата:",chat)
    print("Токен не записан на диск. Не передавайте его в переписке.")


if __name__=='__main__':
    try: main()
    except KeyboardInterrupt: sys.exit("Проверка отменена.")
    except Exception: sys.exit("Не удалось подтвердить связь с Telegram. Проверьте сеть и токен. Подробности скрыты.")
