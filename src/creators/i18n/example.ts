import type { LocaleSlug } from '../../i18n/locales';

/** Text of the example creator page. The dashboard itself uses the creator page's own text. */
export interface ExampleCopy {
  readonly pageTitle: string;
  readonly chip: string;
  readonly title: string;
  readonly body: string;
  readonly username: string;
  readonly usernameHint: string;
  readonly password: string;
  /** One answer for a wrong username and a wrong password. */
  readonly signInError: string;
  readonly signIn: string;
  /** The one mark on every view behind the sign-in. */
  readonly label: string;
}

export const EXAMPLE_COPY: Readonly<Record<LocaleSlug, ExampleCopy>> = {
  en: {
    pageTitle: 'Example creator page · RePasito', chip: 'Example',
    title: 'See what your creator page looks like',
    body: 'Sign in with the username and password we sent you. Everything inside is example data.',
    username: 'Username', usernameHint: 'Your example code, such as SALSABOB',
    password: 'Password', signInError: "That username or password isn't right.", signIn: 'Sign in',
    label: 'Example data',
  },
  es: {
    pageTitle: 'Página de creador de ejemplo · RePasito', chip: 'Ejemplo',
    title: 'Mira cómo sería tu página de creador',
    body: 'Entra con el usuario y la contraseña que te enviamos. Todo lo que verás son datos de ejemplo.',
    username: 'Usuario', usernameHint: 'Tu código de ejemplo, como SALSABOB',
    password: 'Contraseña', signInError: 'El usuario o la contraseña no son correctos.', signIn: 'Entrar',
    label: 'Datos de ejemplo',
  },
  'es-es': {
    pageTitle: 'Página de creador de ejemplo · RePasito', chip: 'Ejemplo',
    title: 'Mira cómo sería tu página de creador',
    body: 'Entra con el usuario y la contraseña que te hemos enviado. Todo lo que verás son datos de ejemplo.',
    username: 'Usuario', usernameHint: 'Tu código de ejemplo, como SALSABOB',
    password: 'Contraseña', signInError: 'El usuario o la contraseña no son correctos.', signIn: 'Entrar',
    label: 'Datos de ejemplo',
  },
  'pt-br': {
    pageTitle: 'Página de criador de exemplo · RePasito', chip: 'Exemplo',
    title: 'Veja como seria a sua página de criador',
    body: 'Entre com o usuário e a senha que enviamos. Tudo o que aparece aqui são dados de exemplo.',
    username: 'Usuário', usernameHint: 'Seu código de exemplo, como SALSABOB',
    password: 'Senha', signInError: 'O usuário ou a senha não estão certos.', signIn: 'Entrar',
    label: 'Dados de exemplo',
  },
  fr: {
    pageTitle: 'Exemple de page créateur · RePasito', chip: 'Exemple',
    title: 'Découvrez à quoi ressemblerait votre page créateur',
    body: "Connectez-vous avec l'identifiant et le mot de passe que nous vous avons envoyés. Toutes les données sont des exemples.",
    username: 'Identifiant', usernameHint: "Votre code d'exemple, comme SALSABOB",
    password: 'Mot de passe', signInError: "L'identifiant ou le mot de passe n'est pas le bon.", signIn: 'Se connecter',
    label: "Données d'exemple",
  },
  it: {
    pageTitle: 'Pagina creator di esempio · RePasito', chip: 'Esempio',
    title: 'Guarda come sarebbe la tua pagina creator',
    body: 'Accedi con il nome utente e la password che ti abbiamo inviato. Tutto quello che vedi sono dati di esempio.',
    username: 'Nome utente', usernameHint: 'Il tuo codice di esempio, come SALSABOB',
    password: 'Password', signInError: 'Il nome utente o la password non sono corretti.', signIn: 'Accedi',
    label: 'Dati di esempio',
  },
  de: {
    pageTitle: 'Beispielseite für Creator · RePasito', chip: 'Beispiel',
    title: 'So würde deine Creator-Seite aussehen',
    body: 'Melde dich mit dem Benutzernamen und dem Passwort an, die wir dir geschickt haben. Alles, was du siehst, sind Beispieldaten.',
    username: 'Benutzername', usernameHint: 'Dein Beispielcode, etwa SALSABOB',
    password: 'Passwort', signInError: 'Benutzername oder Passwort stimmt nicht.', signIn: 'Anmelden',
    label: 'Beispieldaten',
  },
  pl: {
    pageTitle: 'Przykładowa strona twórcy · RePasito', chip: 'Przykład',
    title: 'Zobacz, jak wyglądałaby Twoja strona twórcy',
    body: 'Zaloguj się nazwą użytkownika i hasłem, które Ci wysłaliśmy. Wszystko, co zobaczysz, to dane przykładowe.',
    username: 'Nazwa użytkownika', usernameHint: 'Twój przykładowy kod, np. SALSABOB',
    password: 'Hasło', signInError: 'Nazwa użytkownika lub hasło są nieprawidłowe.', signIn: 'Zaloguj się',
    label: 'Dane przykładowe',
  },
  ru: {
    pageTitle: 'Пример страницы автора · RePasito', chip: 'Пример',
    title: 'Посмотрите, как выглядела бы ваша страница автора',
    body: 'Войдите с именем пользователя и паролем, которые мы вам прислали. Все данные внутри — пример.',
    username: 'Имя пользователя', usernameHint: 'Ваш демо-код, например SALSABOB',
    password: 'Пароль', signInError: 'Неверное имя пользователя или пароль.', signIn: 'Войти',
    label: 'Пример данных',
  },
  ja: {
    pageTitle: 'クリエイターページの見本 · RePasito', chip: '見本',
    title: 'あなたの\u200bクリエイターページの\u200bイメージ',
    body: 'お送りしたユーザー名とパスワードでログインしてください。表示される内容はすべてサンプルデータです。',
    username: 'ユーザー名', usernameHint: 'お送りした見本用コード（例：SALSABOB）',
    password: 'パスワード', signInError: 'ユーザー名またはパスワードが違います。', signIn: 'ログイン',
    label: 'サンプルデータ',
  },
  ko: {
    pageTitle: '크리에이터 페이지 예시 · RePasito', chip: '예시',
    title: '내 크리에이터 페이지 미리 보기',
    body: '보내 드린 사용자 이름과 비밀번호로 로그인하세요. 안에 있는 내용은 모두 예시 데이터입니다.',
    username: '사용자 이름', usernameHint: '예시 코드 (예: SALSABOB)',
    password: '비밀번호', signInError: '사용자 이름 또는 비밀번호가 맞지 않습니다.', signIn: '로그인',
    label: '예시 데이터',
  },
  'zh-hans': {
    pageTitle: '创作者页面示例 · RePasito', chip: '示例',
    title: '看看你的创作者页面会是什么样',
    body: '用我们发给你的用户名和密码登录。里面的内容全部是示例数据。',
    username: '用户名', usernameHint: '你的示例代码，例如 SALSABOB',
    password: '密码', signInError: '用户名或密码不正确。', signIn: '登录',
    label: '示例数据',
  },
};
