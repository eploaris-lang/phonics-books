# 파닉스 책장 (phonics-books)

쪽마다 원어민 음원으로 읽어 주는 파닉스 웹 전자책 모음입니다.

- 책장: `https://<아이디>.github.io/phonics-books/`
- 첫 화면에서 연습 방법 선택: 단어(`?mode=word`) / 문장(`?mode=sentence`)
- 단어 책: `https://<아이디>.github.io/phonics-books/reader/?book=short-a&mode=word` — 단어 + 발음 + 단어 뜻(`meaning`)
- 문장 책: `https://<아이디>.github.io/phonics-books/reader/?book=short-a&mode=sentence` — 문장 + 문장 읽기 + 문장 뜻(`textMeaning`)
- 단어 따라 읽기: `https://<아이디>.github.io/phonics-books/repeat/?book=short-a`

## 폴더 구조

```
phonics-books/
├─ index.html          책장 (books.json을 읽어 목록 표시)
├─ books.json          책 목록
├─ reader/             공용 뷰어 — 모든 책이 함께 씀
├─ repeat/             단어 따라 읽기 (마이크 녹음·저장) — book.json의 word/wordAudio 사용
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
      "wordAudio": "audio/p003.mp3",
      "meaning": "고양이",
      "textMeaning": "나는 고양이를 본다."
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

## 단어 따라 읽기 (repeat/)

- 책의 `word` + `wordAudio`를 모아 단어 소리 → 따라 말할 시간(1.5~8초) → 다음 단어 순서로 진행
- 묶음 선택, 반복 횟수(1~3번), 순서(책 순서/섞기) 설정
- 녹음을 켜면 원어민 소리와 마이크 소리가 한 파일로 녹음되고, 끝나면 들어 보기·기기에 저장·보내기(공유) 가능
- 마이크는 https 주소(GitHub Pages)에서만 동작. Claude 미리보기 등 다른 사이트 안에 넣은 화면에서는 막힐 수 있음
