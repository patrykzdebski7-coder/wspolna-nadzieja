# JavaScript — lekcja 1: podstawy języka i zmienne

## Cel lekcji
Po tej lekcji Mózg powinien umieć:
- wyjaśnić, czym jest JavaScript i gdzie jest uruchamiany;
- odróżnić środowisko przeglądarki od Node.js;
- wybrać między `const` i `let`;
- rozpoznać podstawowe typy danych;
- napisać i wyjaśnić mały program bez kopiowania gotowego rozwiązania.

## 1. Czym jest JavaScript
JavaScript to język programowania używany m.in. do tworzenia interaktywnych stron, aplikacji serwerowych, narzędzi i automatyzacji. Jest standaryzowany jako ECMAScript. Sam język to nie to samo co środowisko uruchomieniowe.

### Przeglądarka
Przeglądarka udostępnia JavaScriptowi m.in. DOM, zdarzenia, `window` i `document`. Dzięki temu kod może reagować na kliknięcia i zmieniać zawartość strony.

### Node.js
Node.js uruchamia JavaScript poza przeglądarką. Udostępnia m.in. dostęp do plików, procesów i sieci. Nie ma automatycznie obiektów `window` ani `document`.

## 2. Zmienne
- `const` — wiązania, którego nie można ponownie przypisać. To domyślny wybór.
- `let` — wiązanie, któremu można przypisać nową wartość.
- `var` — starszy sposób deklaracji; ma inne zasady zakresu i zwykle nie jest zalecany w nowym kodzie.

Przykład:
```js
const appName = "Wspólna Nadzieja";
let completedLessons = 0;

completedLessons = completedLessons + 1;

console.log(appName);
console.log(completedLessons);
```

Uwaga: `const` nie zamraża obiektu. Nie można przypisać do zmiennej innego obiektu, ale właściwości istniejącego obiektu mogą być zmieniane.

## 3. Podstawowe typy danych
- `string` — tekst, np. `"JavaScript"`;
- `number` — liczby, np. `42` lub `3.14`;
- `boolean` — `true` albo `false`;
- `undefined` — wartość nieprzypisana;
- `null` — celowy brak wartości;
- `bigint` — bardzo duże liczby całkowite;
- `symbol` — unikalne identyfikatory;
- `object` — obiekty, tablice i inne struktury obiektowe.

Sprawdzenie typu:
```js
console.log(typeof "tekst"); // string
console.log(typeof 12);      // number
console.log(typeof true);    // boolean
console.log(typeof undefined); // undefined
console.log(typeof null);    // object — historyczna osobliwość języka
```

## 4. Operatory i porównania
- Arytmetyczne: `+`, `-`, `*`, `/`, `%`.
- Przypisania: `=`, `+=`, `-=`.
- Porównania: preferuj `===` i `!==`, które nie wykonują niejawnej konwersji typów.
- Logiczne: `&&`, `||`, `!`.

Przykład:
```js
const age = 20;
const isAdult = age >= 18;
console.log(isAdult); // true
```

## 5. Pierwsze ćwiczenia
Wykonuj samodzielnie. Nie przepisuj odpowiedzi z materiału.

1. Utwórz stałą `studentName` z dowolnym tekstem i wypisz ją w konsoli.
2. Utwórz zmienną `score` równą 10, zwiększ ją o 5 i wypisz wynik.
3. Utwórz zmienne zawierające tekst, liczbę, wartość logiczną, `null` i `undefined`. Wypisz ich typy przez `typeof`.
4. Napisz program, który oblicza średnią z tablicy trzech liczb.
5. Napisz warunek, który wypisze `"pełnoletni"`, gdy wiek wynosi co najmniej 18, a w przeciwnym razie `"niepełnoletni"`.

## 6. Pytania kontrolne
1. Czym różni się język JavaScript od Node.js?
2. Kiedy użyjesz `const`, a kiedy `let`?
3. Czy obiekt zadeklarowany przez `const` można zmodyfikować? Wyjaśnij.
4. Dlaczego w nowym kodzie zwykle wybieramy `===` zamiast `==`?
5. Co zwraca `typeof null` i dlaczego ten wynik może zaskakiwać?

## 7. Wymagany raport Mózgu
Po wykonaniu lekcji podaj:
- krótkie wyjaśnienie każdego pojęcia własnymi słowami;
- kod do wszystkich pięciu ćwiczeń;
- wynik rzeczywistego uruchomienia kodu i informację, w jakim środowisku go uruchomiono;
- odpowiedzi na pięć pytań kontrolnych;
- błędy, które wystąpiły, oraz sposób ich naprawy;
- ocenę pewności i listę tematów wymagających powtórki.

Nie deklaruj uruchomienia kodu ani zaliczenia ćwiczenia, jeśli nie masz rzeczywistego wyniku. Jeśli nie masz dostępu do środowiska Node.js, zgłoś ograniczenie zamiast symulować wykonanie.

## Kryterium zaliczenia
Lekcja jest zaliczona dopiero wtedy, gdy wszystkie ćwiczenia mają poprawne rozwiązania, pytania kontrolne są wyjaśnione własnymi słowami, a kod został rzeczywiście uruchomiony albo jawnie oznaczono brak możliwości uruchomienia.
