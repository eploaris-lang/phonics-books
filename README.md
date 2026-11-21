# 파닉스 책장 (phonics-books)

쪽마다 원어민 음원으로 읽어 주는 파닉스 웹 전자책 모음입니다.

- 책장: `https://<아이디>.github.io/phonics-books/`
- 책 바로가기: `https://<아이디>.github.io/phonics-books/reader/?book=short-a`

## 폴더 구조

```
phonics-books/
├─ index.html          책장 (books.json을 읽어 목록 표시)
├─ books.json          책 목록
├─ reader/             공용 뷰어 — 모든 책이 함께 씀
│  ├─ index.html
│  ├─ reader.css
│  └─ reader.js
└─ books/
   └─ short-a/
      ├─ book.json     쪽별 데이터
      ├─ img/
      └─ audio/
```

## 새 책 추가하기

1. `books/` 아래에 새 폴더를 만든다 (영문 소문자·숫자·하이픈만, 예: `short-e`).
2. 그 안에 `book.json`, `img/`, `audio/`를 넣는다.
3. 루트의 `books.json`에 한 줄을 추가한다.

```json
{ "id": "short-e", "title": "Short e Word Families", "desc": "-et · -en · -ed", "cover": "books/short-e/img/01.webp", "pages": 42 }
```

### book.json 형식

```json
{
  "title": "Short a Word Families",
  "pages": [
    {
      "group": "-at family",
      "text": "I see a cat.",
      "word": "cat",
      "img": "img/01.webp",
      "audio": "audio/p004.mp3",
      "wordAudio": "audio/p003.mp3"
    }
  ]
}
```

- `group`: 시작 화면의 묶음 버튼과 상단 배지에 표시 (없어도 됨)
- `word`: 문장 속에서 빨간색으로 강조되는 낱말. 누르면 `wordAudio`만 재생 (없어도 됨)
- 경로는 모두 그 책 폴더 기준

## GitHub Pages 켜기

Settings → Pages → Build and deployment → Source: **Deploy from a branch** → Branch: `main` / `(root)` → Save.
몇 분 뒤 위 주소로 열린다.

## 참고

- 내 컴퓨터에서 `index.html`을 더블클릭해 열면 책 목록이 안 보일 수 있다 (브라우저가 로컬 파일 읽기를 막음). GitHub Pages에 올리면 정상 동작.
- 공개 레포의 Pages 사이트는 주소를 아는 누구나 볼 수 있다. 교재 이용 범위를 확인한 뒤 올릴 것.
