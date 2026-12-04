(() => {
  "use strict";

  const STORAGE_KEY = "metacognition_diary_entries_v1";
  const MONTHLY_REPORT_STORAGE_KEY = "metacognition_diary_monthly_reports_v1";
  const AI_CONFIG_STORAGE_KEY = "metacognition_diary_ai_config_v1";
  const TONE_STORAGE_KEY = "metacognition_diary_snark_v1";
  const MONTHLY_REPORT_MIN_ENTRIES = 15;
  const WEEKDAYS_KO = ["일", "월", "화", "수", "목", "금", "토"];

  const AI_PROVIDERS = {
    builtin: {
      label: "기본 탑재 분석기",
      defaultModel: "",
      needsKey: false,
      needsModel: false,
      needsEndpoint: false
    },
    ollama: {
      label: "Ollama",
      defaultModel: "qwen2.5:7b",
      defaultEndpoint: "http://localhost:11434",
      needsKey: false,
      needsModel: true,
      needsEndpoint: true
    },
    gemini: {
      label: "Gemini",
      defaultModel: "gemini-3.5-flash-lite",
      needsKey: true,
      needsModel: true,
      needsEndpoint: false
    },
    openai: {
      label: "OpenAI",
      defaultModel: "gpt-4o-mini",
      needsKey: true,
      needsModel: true,
      needsEndpoint: false
    },
    anthropic: {
      label: "Claude",
      defaultModel: "claude-sonnet-4-20250514",
      needsKey: true,
      needsModel: true,
      needsEndpoint: false
    }
  };

  const SAMPLE_INPUTS = {
    tired:
      "오늘도 해야 할 일을 다 못 끝낸 것 같아 내내 마음이 조급했다. 남들은 다 자기 속도로 잘 가는 것 같은데 나만 제자리걸음인 기분. 저녁이 되니 몸도 축 처지고, 괜히 나 자신한테만 날카롭게 굴었던 하루였다.",
    proud:
      "미루기만 하던 정리를 드디어 오늘 30분만 투자해서 끝냈다. 대단한 일은 아니지만, 시작하기 전까지 머릿속으로만 크게 키우던 걱정이 막상 손대니 별것 아니었다는 걸 몸으로 느꼈다. 스스로가 조금 대견한 밤이다.",
    relation:
      "상대방의 짧은 말투 하나가 하루 종일 맴돈다. 별뜻 없었을 수도 있는데 자꾸 내 잘못이 있나 되짚게 된다. 다른 사람 마음을 추측하느라 정작 내 오늘 기분을 챙기지 못한 것 같다."
  };

  /**
   * API 키 없이 동작하는 테마별 한국어 문맥 분석 프로파일
   */
  const MILD_TOPIC_REPLIES = {
    diet_food: {
      summary: "오늘의 식사와 몸의 감각을 돌아본 날",
      reaction: (q) => `‘${q}’ 같은 생각을 떠올리며 하루를 지나왔나 보다. 무엇을 먹을지 고민하고 돌이켜보는 순간에도 결국 내 몸을 챙기고 싶은 마음이 살짝 묻어나네.`,
      twist: "너무 죄책감 가지기보다, 내일 한 끼를 조금 더 기분 좋게 챙겨 먹자는 쪽으로 마음을 두면 좋겠다.",
      bridge: "오늘 먹은 것과 느낀 기분을 그대로 받아들이는 것만으로도 충분해."
    },
    work_study: {
      summary: "해야 할 일 사이에서 묵묵히 버텨낸 하루",
      reaction: (q) => `‘${q}’ 때문에 오늘 꽤 에너지를 많이 쓴 모양이다. 내 몫을 해내려고 애쓰다 보면 마음이 금방 지치기 마련이지.`,
      twist: "오늘 내가 직접 바꿀 수 있었던 부분만 조용히 남기고, 버거웠던 무게는 이 밤에 잠시 내려놓자.",
      bridge: "하루의 수고 뒤에 스스로에게 건네는 작은 쉼표가 내일을 버틸 힘이 돼줄 거야."
    },
    money_spend: {
      summary: "소비와 마음의 빈틈을 함께 돌아본 날",
      reaction: (q) => `‘${q}’ 라는 기록을 보니 오늘 지출이나 경제적인 부분에 마음이 쓰였던 것 같다. 물건보다 그 순간 달래고 싶었던 기분이 먼저 있었을지도 몰라.`,
      twist: "지나간 소비를 자책하기보다 다음 선택 앞에서 잠깐 숨을 고르는 연습으로 충분해.",
      bridge: "진짜 나에게 필요한 게 무엇인지 가만히 들여다보는 시간이 되길 바라."
    },
    relationship: {
      summary: "타인과의 거리 속에서 내 마음을 살핀 날",
      reaction: (q) => `‘${q}’ 때문에 하루 동안 마음이 여러 번 오갔나 보다. 상대의 마음을 헤아리려 애쓰다 보니 정작 내 기분을 돌볼 여유가 부족했던 느낌이야.`,
      twist: "상대의 감정과 나의 감정을 조금 떨어뜨려 놓고 보면 마음이 한결 가벼워질 거야.",
      bridge: "타인의 반응만큼이나 오늘 내 마음이 느낀 온도도 소중히 챙겨주자."
    },
    sleep_fatigue: {
      summary: "지친 몸과 마음을 잠시 쉬게 해줘야 할 날",
      reaction: (q) => `‘${q}’ 라는 말에서 오늘 꽤 많은 피로가 쌓여 있었다는 게 그대로 전해진다. 그만큼 하루를 버티느라 애썼다는 뜻이기도 하겠지.`,
      twist: "오늘은 잘잘못을 따지기보다 따뜻한 물 한 잔 마시고 일찍 눈을 붙이는 게 가장 좋은 선택이야.",
      bridge: "충분한 휴식 뒤에는 오늘 무겁던 생각들도 조금은 가벼워져 있을 거야."
    },
    procrastination: {
      summary: "잠시 멈칫했지만 다시 시작점을 찾아본 날",
      reaction: (q) => `‘${q}’ 하며 하루를 보낸 게 조금 아쉬웠나 보다. 막상 시작하기 전엔 마음이 무거워서 자꾸 다른 곳으로 시선이 돌아가기 쉽지.`,
      twist: "모든 걸 한꺼번에 끝내려 하지 말고, 내일은 아주 작은 한 걸음만 가볍게 내딛어 보자.",
      bridge: "스스로를 몰아세우기보다 작게 시작할 수 있는 틈을 만들어주는 편이 훨씬 오래 가."
    },
    anxiety_worry: {
      summary: "다가오지 않은 내일보다 오늘에 머물러본 날",
      reaction: (q) => `‘${q}’ 같은 걱정 때문에 마음이 조급해졌던 하루였나 보다. 아직 오지 않은 장면까지 미리 대비하려다 보니 어깨에 힘이 많이 들어간 것 같아.`,
      twist: "지금 내 손에 닿아 있는 오늘의 작은 일 하나에만 시선을 두면 불안도 조금 잦아들 거야.",
      bridge: "오늘 하루를 글로 꺼내어 바라본 것만으로도 이미 마음의 거리를 잘 지켜낸 셈이야."
    },
    self_blame: {
      summary: "스스로에게 조금 더 다정해져도 좋을 하루",
      reaction: (q) => `‘${q}’ 하며 스스로를 유독 엄격하게 돌아본 모양이다. 다른 사람에게는 쉽게 건넸을 위로의 말을 자기 자신에게만 아끼는 편인 것 같네.`,
      twist: "모자랐던 조각보다 오늘 여기까지 걸어온 수고를 먼저 알아봐 주면 좋겠어.",
      bridge: "완벽하지 않아도 괜찮아. 오늘의 나에게도 친구에게 대하듯 다정함을 빌려주자."
    },
    small_win: {
      summary: "작은 한 걸음으로 기분 좋은 변화를 만든 날",
      reaction: (q) => `‘${q}’ 덕분에 오늘 마음이 한결 가벼워진 느낌이야. 막연하던 일도 직접 손대어 보면 생각보다 다룰 만하다는 걸 스스로 확인했네.`,
      twist: "오늘 만든 이 작은 성취감이 다음에도 기분 좋은 출발선이 되어줄 거야.",
      bridge: "작은 시작을 가볍게 여기지 않고 스스로 칭찬해 준 오늘을 오래 기억하자."
    },
    positive_chill: {
      summary: "바쁜 흐름 속에서 잠시 숨을 고른 평온한 날",
      reaction: (q) => `‘${q}’ 같은 순간 덕분에 오늘 하루 결이 훨씬 부드러워졌나 보다. 바쁘게 흘러가는 시간 속에서 잠깐 멈춰 숨을 쉴 줄 아는 여유가 보기 좋아.`,
      twist: "오늘 느낀 고요하고 편안한 감각이 내일을 지나가는 데도 좋은 버팀목이 될 거야.",
      bridge: "지금 곁에 있는 작은 평온을 온전히 느낀 것만으로도 충분히 멋진 하루였어."
    },
    general: {
      summary: "평범한 하루의 생각들을 차분히 정리한 날",
      reaction: (q) => `‘${q}’ 라는 문장 속에 오늘 하루 주인이 품고 있던 생각과 기분이 고스란히 담겨 있네. 거창한 일이 없어도 하루를 글로 남겨보는 순간이 참 의미 있어.`,
      twist: "오늘의 생각들을 종이에 살짝 내려놓고 나면, 마음속 자리도 조금은 넓어질 거야.",
      bridge: "오늘 하루를 이렇게 한 걸음 밖에서 바라본 것만으로도 충분히 잘 걸어왔어."
    }
  };

  const TOPIC_PROFILES = [
    {
      id: "diet_food",
      label: "식단·메뉴",
      keywords: ["치킨", "야식", "살", "다이어트", "폭식", "배고", "뭐먹", "먹지", "메뉴", "점심", "저녁", "배달", "라면", "먹었", "맛집", "운동", "헬스", "러닝", "몸무게", "술", "맥주", "소주"],
      summaries: [
        "뭘 먹을지 고민하는 게 하루 최대 난제인 날",
        "입은 즐겁고 양심은 살짝 찔린 하루",
        "먹을 거 생각에 진심이 뚝뚝 묻어난 날"
      ],
      reactions: [
        (q) => `‘${q}’ 이러고 있네 ㅋㅋ 인생 최대 고민이 오늘 메뉴 고르는 거면 사실 꽤 평화로운 하루 아닌가 싶음.`,
        (q) => `아.. 주인 또 먹는 거 얘기 들고 왔네. ‘${q}’ 고민할 시간에 배달앱 리뷰 별점순으로 이미 3바퀴 돌았을 거 다 안다.`,
        (q) => `‘${q}’ 라니 오늘도 식욕이 이성을 가뿐히 이겼구만. 먹기 전엔 세상 진지하게 고민하다가 막상 입에 들어가면 고민 0.1초 만에 끝나는 거 국룰이죠?`
      ],
      twists: [
        "그래놓고 결국 제일 손에 가까운 거나 평소 먹던 거 또 시킬 확률 95%임.",
        "먹고 싶으면 그냥 눈치 보지 말고 맛있게 먹고 내일 조금 더 걸으면 됨. 찔려할 거면 아예 먹질 말든가.",
        "뭐 먹을지 정하는 데 에너지 다 쓰지 말고 맛있게 먹고 기분이나 챙겨라."
      ],
      quotes: [
        {
          quote: "네 몸을 돌보지 않는 사람은 자신의 집을 헐어 땔감으로 쓰는 사람과 같다.",
          author: "에피쿠로스 (Epicurus)",
          bridge: "어차피 배달앱 못 지울 거 알지만, 내일 한 끼쯤은 좀 가볍게 먹어봐라."
        },
        {
          quote: "절제는 쾌락을 포기하는 것이 아니라, 더 오래 즐기기 위한 기술이다.",
          author: "아리스토텔레스 (Aristotle)",
          bridge: "지금 당장 입 즐거운 거 참기 힘든 건 알겠는데, 내일 후회할 짓은 줄여보자 좀."
        }
      ]
    },
    {
      id: "work_study",
      label: "일·공부",
      keywords: ["회사", "출근", "퇴근", "야근", "팀장", "상사", "회의", "업무", "프로젝트", "보고서", "일", "공부", "시험", "과제", "알바", "면접", "취업"],
      summaries: [
        "일 치이다가 기운 다 빠지고 퇴근한 날",
        "남 눈치 보며 일하다 혼자 속 썩은 날",
        "할 일 산더미 앞에서 한숨만 쉰 하루"
      ],
      reactions: [
        (q) => `아.. 주인 또 일 얘기 들고 왔네... ‘${q}’ 이러면서 속으로 백 번은 때려치우고 싶었을 거 눈에 선함.`,
        (q) => `결국 오늘도 ‘${q}’ 때문에 기운 다 빨리고 왔죠? 회사나 공부가 네 인생 전부도 아닌데 거기다 멘탈까지 갈아 넣고 있는 거 보면 참 답답함.`
      ],
      twists: [
        "그래놓고 막상 내일 아침 되면 또 알람 끄고 꾸역꾸역 나갈 거면서 뭘 그리 억울해함.",
        "그 상황에서 네가 통제할 수 있던 거랑 남이 던진 똥볼이랑 구분 좀 해라. 다 네 책임 아님."
      ],
      quotes: [
        {
          quote: "네가 통제할 수 있는 것에 집중하고, 통제할 수 없는 것은 내버려 두라.",
          author: "에픽테토스 (Epictetus)",
          bridge: "조언해줘봤자 내일도 똑같이 스트레스 받을 거 알지만, 네 몫 아닌 것까지 짊어지진 마라."
        },
        {
          quote: "일이 우리를 지치게 하는 것이 아니라, 일에 끌려다니는 태도가 우리를 지치게 한다.",
          author: "세네카 (Lucius Annaeus Seneca)",
          bridge: "어차피 또 바쁘게 살 거긴 한데, 멘탈까지는 반납하지 말고 적당히 선 그어라."
        }
      ]
    },
    {
      id: "money_spend",
      label: "돈·소비",
      keywords: ["돈", "월급", "카드", "결제", "지출", "소비", "샀", "질렀", "충동", "주식", "코인", "텅장", "비싸", "거지", "적금"],
      summaries: [
        "지갑은 얇아지고 후회만 두툼해진 날",
        "스트레스 풀려다 통장 잔고 보고 현타 온 날",
        "결제 버튼 누르고 나서 이성 돌아온 하루"
      ],
      reactions: [
        (q) => `‘${q}’... 아 이 인간 또 지갑 열었거나 잔고 보고 현타 왔네 ㅋㅋ 스트레스 받는다고 돈 쓰는 거 보면 치료가 안 됨.`,
        (q) => `어휴 ‘${q}’ 이러고 있네. 결제할 땐 '나를 위한 선물' 이러더니 청구서 볼 땐 세상 억울한 표정 짓는 거 레퍼토리 진짜 안 바뀜.`
      ],
      twists: [
        "어차피 다음 달 월급 들어오면 또 까먹고 장바구니 채울 거 다 알고 있음.",
        "그래도 이미 나간 돈 붙잡고 끙끙대봤자 안 돌아오니까 다음 지출 하나만 막아봐라."
      ],
      quotes: [
        {
          quote: "부유함이란 많은 것을 소유함이 아니라, 적은 것으로도 만족할 줄 아는 데 있다.",
          author: "에픽테토스 (Epictetus)",
          bridge: "장바구니 비우라고 백날 말해봤자 또 누를 거 알지만, 결제 전 10분만 참아봐라."
        },
        {
          quote: "우리는 필요해서 사는 것이 아니라, 공허함을 채우려고 사는 경우가 더 많다.",
          author: "에리히 프롬 (Erich Fromm)",
          bridge: "기분 안 좋을 때마다 카드 긁는 버릇 좀 고쳐라 ㄹㅇ."
        }
      ]
    },
    {
      id: "relationship",
      label: "인간관계",
      keywords: ["말투", "상대", "사람", "눈치", "오해", "섭섭", "서운", "관계", "친구", "동료", "애인", "남친", "여친", "카톡", "연락", "표정", "거절", "싸움", "짜증"],
      summaries: [
        "남의 말 한마디에 혼자 뇌절 드라마 찍은 날",
        "상대 기분 맞추다 내 기분 날려먹은 하루",
        "카톡 답장 하나에 마음속 법정 연 날"
      ],
      reactions: [
        (q) => `이 인간 또 남 눈치 보다가 멘탈 나갔네... ‘${q}’ 이러고 있는데, 정작 상대방은 지금 치킨 뜯으면서 네 생각 1도 안 하고 있을 걸?`,
        (q) => `‘${q}’ 때문에 하루 종일 머리 굴린 거 봐라. 남의 속마음이라는 알 수 없는 퍼즐 혼자 맞추느라 네 오늘 하루를 통째로 갖다 바쳤죠?`
      ],
      twists: [
        "남한테는 쓸데없이 배려심 넘치면서 정작 본인 마음은 쓰레기통에 처박아두는 거 보면 답답함.",
        "조언해줘봤자 내일 또 똑같이 눈치 볼 거 알지만, 상대 기분은 그 사람 사정이지 네 숙제가 아님."
      ],
      quotes: [
        {
          quote: "우리를 괴롭히는 것은 사건 자체가 아니라, 그 사건에 대한 우리의 해석이다.",
          author: "에픽테토스 (Epictetus)",
          bridge: "상대 말 뒤에 네가 갖다 붙인 뇌피셜 한 꺼풀만 걷어내도 훨씬 조용해질 거임."
        },
        {
          quote: "타인의 머리속에서 벌어지는 일로 자신의 평온을 거래하지 마라.",
          author: "마르쿠스 아우렐리우스 (Marcus Aurelius)",
          bridge: "백날 말해봤자 또 신경 쓸 거 다 아는데, 혼자 뇌절하는 건 슬슬 그만해라."
        }
      ]
    },
    {
      id: "sleep_fatigue",
      label: "피로·수면",
      keywords: ["피곤", "졸려", "잠", "밤샘", "새벽", "기절", "무기력", "침대", "누워", "눕", "지쳤", "지침", "녹초", "체력", "몸살"],
      summaries: [
        "배터리 3%로 하루 종일 버티다 방전된 날",
        "침대와 물아일체 되길 간절히 바란 하루",
        "체력 바닥나서 아무 생각도 안 돌아가는 밤"
      ],
      reactions: [
        (q) => `아.. 주인 또 방전돼서 기어 들어왔네. ‘${q}’ 이러고 있는데, 어제 새벽까지 폰 안 보고 일찍 잤으면 덜 피곤했을 거 아님?`,
        (q) => `‘${q}’ 보니까 오늘 영혼까지 탈탈 털렸구만. 체력은 거지인데 머릿속 생각만 풀가동 돌리니까 당연히 지치지.`
      ],
      twists: [
        "그래놓고 오늘도 침대 누워서 유튜브 쇼츠 1시간 더 볼 거 다 보인다 보여.",
        "오늘은 자기계발이고 뭐고 헛소리 적지 말고 그냥 폰 내려놓고 자는 게 이득임."
      ],
      quotes: [
        {
          quote: "마음도 밭과 같아서 때로는 쉬게 두어야 다시 풍성한 열매를 맺는다.",
          author: "세네카 (Lucius Annaeus Seneca)",
          bridge: "쉬라고 하면 또 죄책감 느낄 거 알지만, 방전된 폰으로 뭘 돌릴 생각 좀 마라."
        },
        {
          quote: "피로는 게으름의 증거가 아니라, 몸이 보내는 가장 정직한 청구서다.",
          author: "쇼펜하우어 (Arthur Schopenhauer)",
          bridge: "오늘 밤엔 제발 아무 생각 말고 불부터 끄고 누워라."
        }
      ]
    },
    {
      id: "procrastination",
      label: "미루기·딴짓",
      keywords: ["미루", "미뤘", "딴짓", "유튜브", "쇼츠", "인스타", "릴스", "폰", "게으", "아무것도", "안 했", "빈둥", "귀찮"],
      summaries: [
        "할 일 놔두고 도파민에 영혼 판 하루",
        "시작만 미루다가 하루 다 날려먹은 날",
        "아무것도 안 했는데 괜히 피곤한 밤"
      ],
      reactions: [
        (q) => `아.. 주인 또 아무것도 안 하고 하루 날렸네 ㅋㅋ ‘${q}’ 이러면서 양심은 살아있어가지고 일기장엔 또 쓰러 왔죠?`,
        (q) => `‘${q}’ 하는 거 보니까 오늘 하루 종일 쇼츠나 릴스 보다가 시계 보고 깜짝 놀랐을 듯. 막상 10분이면 끝날 일인데 시작하기 전에만 세상 망할 것처럼 뜸 들이죠?`
      ],
      twists: [
        "내일은 꼭 일찍 일어나서 다 할 거라고 또 거창한 계획 세울 거면서 입만 살았음.",
        "그래도 오늘 뭐라도 미뤘다는 걸 인정은 했네. 내일은 거창하게 말고 딱 5분만 손대봐라."
      ],
      quotes: [
        {
          quote: "내일로 미루는 것은 오늘의 책임을 미래의 낯선 사람에게 떠넘기는 일이다.",
          author: "세네카 (Lucius Annaeus Seneca)",
          bridge: "어차피 내일의 너도 똑같이 귀찮아할 거니까 웬만하면 5분짜리 하나는 지금 치워라."
        },
        {
          quote: "완벽해질 때까지 기다리는 사람은 결국 아무것도 시작하지 못한다.",
          author: "볼테르 (Voltaire)",
          bridge: "각 잡고 시작할 생각 말고 대충이라도 손부터 대는 연습 좀 해라."
        }
      ]
    },
    {
      id: "anxiety_worry",
      label: "조급·불안",
      keywords: ["조급", "불안", "걱정", "늦", "제자리", "못 끝", "밀린", "초조", "압박", "두렵", "망했", "큰일", "불투명"],
      summaries: [
        "안 일어난 미래 걱정 미리 가불해서 쓴 날",
        "머릿속 시뮬레이션만 돌리다 지친 하루",
        "남 속도와 비교하다 혼자 급발진한 날"
      ],
      reactions: [
        (q) => `아.. 주인 또 왔네... ‘${q}’ 이러면서 아직 오지도 않은 미래까지 미리 땡겨서 걱정하고 있죠?`,
        (q) => `‘${q}’ 보니까 오늘도 남들이랑 비교하면서 혼자 발 동동 굴렀나 보네. 머릿속으로 망하는 시나리오 100개 돌린다고 현실이 해결되진 않는데 참 한결같다.`
      ],
      twists: [
        "어차피 사람은 걱정하고 싶을 때 걱정하기 마련이라 말려도 소용없긴 함. 근데 지금 걱정 80%는 일주일 뒤면 기억도 안 날 걸?",
        "그 불안한 에너지 10분의 1만 지금 당장 손에 잡히는 일 하나에 써먹었으면 벌써 끝났을 듯."
      ],
      quotes: [
        {
          quote: "우리는 현실에서보다 상상 속에서 더 자주 고통받는다.",
          author: "세네카 (Lucius Annaeus Seneca)",
          bridge: "조언해줘봤자 또 머리 싸맬 거 알지만, 세네카 형 말처럼 상상 좀 줄여봐라."
        },
        {
          quote: "걱정은 내일의 슬픔을 덜어주는 것이 아니라, 오늘의 힘만 빼앗아 갈 뿐이다.",
          author: "코리 텐 붐 (Corrie ten Boom)",
          bridge: "내일 걱정까지 오늘 가불해서 쓰지 말고 일단 오늘치만 숨 쉬어라."
        }
      ]
    },
    {
      id: "self_blame",
      label: "자책·후회",
      keywords: ["자책", "한심", "부족", "실수", "후회", "날카롭", "못났", "바보", "멍청", "왜 이럴까", "내가 그렇지"],
      summaries: [
        "남한텐 관대하면서 본인만 개같이 패는 날",
        "지나간 일 붙잡고 셀프 이불킥 날린 하루",
        "모자란 조각만 확대해서 본 우울한 밤"
      ],
      reactions: [
        (q) => `아.. 주인 미친거 또 시작됐네. ‘${q}’ 이러면서 자기 자신을 동네북처럼 두들겨 패고 있는 거 봐라.`,
        (q) => `‘${q}’ 같은 소리 또 하고 있죠? 남이 똑같은 실수 했으면 '그럴 수도 있지' 했을 거면서, 본인한테만 왜 이렇게 판사 빙의해서 사형 선고 내림?`
      ],
      twists: [
        "자책한다고 지나간 시간이 되돌아오는 것도 아닌데, 반성은 1분만 하고 그만 좀 패라.",
        "어차피 내일 또 이불킥할 거 알지만, 오늘은 그냥 '아 몰라 다음엔 안 그럼 ㅅㄱ' 하고 넘어가도 됨."
      ],
      quotes: [
        {
          quote: "너 자신을 가장 좋은 친구처럼 대하라. 너는 평생 너와 함께 살아야 한다.",
          author: "미셸 드 몽테뉴 (Michel de Montaigne)",
          bridge: "평생 같이 살 내 편을 그렇게 매일 패놓으면 나중에 누가 버텨주냐."
        },
        {
          quote: "실수를 부끄러워하지 마라. 실수를 고치지 않는 것이 진짜 허물이다.",
          author: "공자 (Confucius)",
          bridge: "자책할 기운 있으면 다음에 어떻게 할지 한 줄만 적고 끝내라 좀."
        }
      ]
    },
    {
      id: "small_win",
      label: "성취·뿌듯",
      keywords: ["뿌듯", "대견", "해냈", "끝냈", "성취", "시작", "완료", "성공", "합격", "칭찬", "해결", "정리"],
      summaries: [
        "웬일로 미루던 거 하나 치우고 으쓱한 날",
        "작은 착수 하나로 머릿속 안개 걷은 하루",
        "게으름 이기고 사람 노릇 좀 해낸 밤"
      ],
      reactions: [
        (q) => `오? 웬일로 ‘${q}’ 이런 걸 다 해냈대? 해가 서쪽에서 떴나 싶다가도 막상 해보니 별거 아니었죠?`,
        (q) => `‘${q}’ 라니 오늘 꽤 치웠네. 맨날 시작 전에만 세상 무너질 것처럼 뜸 들이더니, 막상 손대면 잘하는 거 본인도 이제 좀 알 때 되지 않았음?`
      ],
      twists: [
        "칭찬해주면 내일 바로 풀려서 또 누울까 봐 걱정되긴 하는데, 오늘 한 건 인정해 준다.",
        "이 기분 까먹지 말고 다음에 또 미루고 싶어질 때 오늘 일기 다시 펼쳐봐라."
      ],
      quotes: [
        {
          quote: "잘 시작하는 것은 작지만, 결코 작은 일이 아니다.",
          author: "소크라테스 (Socrates)",
          bridge: "별거 아닌 것처럼 보여도 일단 시작한 게 반은 먹은 거니까 오늘만큼은 좀 으쓱해라."
        },
        {
          quote: "위대한 일은 충동이 아니라 작은 일들의 연속으로 이루어진다.",
          author: "빈센트 반 고흐 (Vincent van Gogh)",
          bridge: "내일 또 까먹고 게을러지지만 말자 제발."
        }
      ]
    },
    {
      id: "positive_chill",
      label: "여유·기분전환",
      keywords: ["산책", "하늘", "커피", "조용", "여유", "바람", "책", "행복", "기분 좋", "웃", "맛있", "재밌", "힐링", "고맙", "감사"],
      summaries: [
        "잠깐 숨 고르고 사람답게 여유 부린 날",
        "도파민 끊고 소소한 평화 챙긴 하루",
        "모처럼 날 세우지 않고 둥글게 보낸 밤"
      ],
      reactions: [
        (q) => `아 오늘은 또 무슨 바람이 불어서 ‘${q}’ 이러고 차분한 척하네 ㅋㅋ 맨날 급발진하다가 가끔 이렇게 브레이크 밟는 건 좋긴 함.`,
        (q) => `‘${q}’ 보니까 오늘 모처럼 기분이 괜찮았나 보다. 평소에도 이렇게 좀 둥글둥글하게 굴면 얼마나 좋음?`
      ],
      twists: [
        "이 평화가 내일 아침 알람 소리 듣자마자 박살 날 거 알지만, 오늘 밤만큼은 좀 누려둬라.",
        "이렇게 기분 괜찮았던 날의 감각을 저장해 둬야 나중에 또 현타 올 때 버틴다."
      ],
      quotes: [
        {
          quote: "주의를 기울이는 것, 그것이 가장 순수하고 드문 형태의 관대함이다.",
          author: "시몬 베유 (Simone Weil)",
          bridge: "오늘 네가 잠깐 멈춰서 숨 고른 게 생각보다 큰 자산이 될 거임."
        },
        {
          quote: "행복은 무언가를 더 얻는 데 있지 않고, 지금 있는 것을 제대로 느끼는 데 있다.",
          author: "에피쿠로스 (Epicurus)",
          bridge: "어차피 내일 또 툴툴댈 거 알지만 오늘 기분 좋은 건 기억해 둬라."
        }
      ]
    }
  ];

  const DEFAULT_TOPIC = {
    id: "general",
    label: "일상",
    summaries: [
      "별일 없는 척 또 복잡한 생각 굴린 날",
      "소소한 생각 조각 하나 툭 던져놓은 날",
      "그럭저럭 굴러가긴 했는데 왠지 모를 하루",
      "짧은 문장 뒤에 머릿속 딴생각 비친 날"
    ],
    reactions: [
      (q) => `아.. 주인 또 왔네... ‘${q}’ 이러면서 오늘 하루를 요약해 놨는데, 딱히 큰 사건이 없어도 머릿속은 꽤나 시끄러웠나 보다.`,
      (q) => `‘${q}’ 라... 대단한 일 없는 척 적어놨지만 행간에 피곤함이랑 딴생각이 슬쩍 묻어나는 거 봐라.`,
      (q) => `‘${q}’ 딱 이 말만 적어두고 간 걸 보니 오늘은 길게 설명할 기력조차 없거나, 반대로 별일 없이 무난하게 흘러간 모양이네.`,
      (q) => `오늘 일기 키워드가 ‘${q}’ 구만. 겉보기엔 사소한 한 줄인데 정작 지금 이 순간 네 머리를 제일 많이 차지하고 있던 생각이 이거였죠?`
    ],
    twists: [
      "뭐 거창한 사건 없어도 하루가 다 그런 거지. 굳이 의미 부여하느라 머리 굴리지 말고 오늘 할 일 끝났으면 그냥 쉬어라.",
      "그래도 머릿속에만 묵혀두지 않고 이렇게 글자로 꺼내놓은 것 자체가 생각 정리는 절반 된 셈임.",
      "매일 대단한 깨달음이 나와야 하는 건 아니니까 오늘은 이 정도 기록만 남기고 넘어가도 충분함.",
      "이렇게 가볍게 툭 던져놓고 가도 내일 다시 보면 그때 내 머릿속 상태가 꽤 적나라하게 보일 거다."
    ],
    quotes: [
      {
        quote: "네 정신이 자주 머무는 생각의 빛깔에 따라, 네 영혼의 색도 물들어 간다.",
        author: "마르쿠스 아우렐리우스 (Marcus Aurelius)",
        bridge: "사소한 생각 하나가 오늘 네 기분 색깔을 다 정해버리니까 가끔은 무슨 생각 중인지 한 번씩 체크해 봐라."
      },
      {
        quote: "성찰하지 않는 삶은 살 가치가 없다.",
        author: "소크라테스 (Socrates)",
        bridge: "소크라테스 말까지는 좀 거창하긴 한데, 매일 한 줄이라도 적는 건 나름 기특하긴 함."
      }
    ]
  };

  /* -------------------- Date & Text Helpers -------------------- */
  function toDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function formatKoreanDate(key) {
    const dt = parseDateKey(key);
    const weekday = WEEKDAYS_KO[dt.getDay()];
    return `${dt.getFullYear()}년 ${dt.getMonth() + 1}월 ${dt.getDate()}일 ${weekday}요일`;
  }

  function hashText(str) {
    let h = 0;
    for (let i = 0; i < str.length; i += 1) {
      h = (h * 31 + str.charCodeAt(i)) >>> 0;
    }
    return h;
  }

  function extractKeySnippet(text) {
    const sentences = text
      .split(/[\n.!?]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 4);

    const target = sentences[0] || text.trim();
    const cleaned = target.replace(/\s+/g, " ");
    if (cleaned.length <= 24) return cleaned;
    return `${cleaned.slice(0, 22).trim()}…`;
  }

  function getRecentPastEntries(currentDateKey) {
    return Object.keys(state.entries)
      .filter((k) => k < currentDateKey && state.entries[k]?.text)
      .sort()
      .reverse()
      .slice(0, 3)
      .map((k) => state.entries[k]);
  }

  /* -------------------- AI Config Storage -------------------- */
  function getDefaultAiConfig() {
    return {
      provider: "builtin",
      model: "",
      endpoint: "http://localhost:11434",
      apiKey: "",
      fallbackEnabled: true
    };
  }

  const DEPRECATED_GEMINI_MODELS = new Set([
    "gemini-1.5-flash",
    "gemini-2.0-flash",
    "gemini-2.5-flash"
  ]);

  function loadAiConfig() {
    try {
      const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          const provider = AI_PROVIDERS[parsed.provider] ? parsed.provider : "builtin";
          let model = (parsed.model || AI_PROVIDERS[provider].defaultModel || "").trim();
          let migrated = false;
          if (provider === "gemini" && DEPRECATED_GEMINI_MODELS.has(model)) {
            model = AI_PROVIDERS.gemini.defaultModel;
            migrated = true;
          }
          const loaded = {
            provider,
            model,
            endpoint: (parsed.endpoint || "http://localhost:11434").trim(),
            apiKey: (parsed.apiKey || "").trim(),
            fallbackEnabled: parsed.fallbackEnabled !== false
          };
          if (migrated) saveAiConfig(loaded);
          return loaded;
        }
      }
    } catch (_) {
      // ignore storage errors
    }
    return getDefaultAiConfig();
  }

  function saveAiConfig(config) {
    try {
      localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch (_) {
      // ignore storage errors
    }
  }

  function loadSnarkMode() {
    try {
      const raw = localStorage.getItem(TONE_STORAGE_KEY);
      if (raw === "false") return false;
      if (raw === "true") return true;
    } catch (_) {
      // ignore storage errors
    }
    return true;
  }

  function saveSnarkMode(enabled) {
    try {
      localStorage.setItem(TONE_STORAGE_KEY, enabled ? "true" : "false");
    } catch (_) {
      // ignore storage errors
    }
  }

  /* -------------------- Built-in Contextual Korean Analyzer -------------------- */
  function reflectLocally(text, dateKey, snarkMode = true) {
    const normalized = text.trim();
    const h = hashText(normalized + (dateKey || ""));
    const snippet = extractKeySnippet(normalized);

    let bestTopic = null;
    let bestScore = 0;

    for (const profile of TOPIC_PROFILES) {
      let score = 0;
      for (const kw of profile.keywords) {
        if (normalized.includes(kw)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestTopic = profile;
      }
    }

    const chosen = bestTopic || DEFAULT_TOPIC;
    const quoteObj = chosen.quotes[(h >>> 1) % chosen.quotes.length] || chosen.quotes[0];

    if (snarkMode === false) {
      const mild = MILD_TOPIC_REPLIES[chosen.id] || MILD_TOPIC_REPLIES.general;
      const pastEntries = dateKey ? getRecentPastEntries(dateKey) : [];
      let mildRepeat = "";
      for (const prev of pastEntries) {
        const overlap = chosen.keywords
          ? chosen.keywords.find((kw) => prev.text.includes(kw))
          : null;
        if (overlap) {
          mildRepeat = ` 며칠 전(${parseDateKey(prev.dateKey).getDate()}일)에도 '${overlap}' 때문에 마음이 쓰였던 걸 보면 요즘 이 주제가 계속 곁을 맴도는 모양이야.`;
          break;
        }
      }
      return {
        oneLineSummary: mild.summary,
        diaryComment: `${mild.reaction(snippet)}${mildRepeat} ${mild.twist}`.trim(),
        quote: quoteObj.quote,
        quoteAuthor: quoteObj.author,
        quoteBridge: mild.bridge,
        sourceType: "builtin",
        sourceLabel: "기본 탑재 문맥 분석기 · 순한맛"
      };
    }

    // 과거 일기와 주제/키워드가 겹치는지 대조
    const pastEntries = dateKey ? getRecentPastEntries(dateKey) : [];
    let repeatHook = "";
    for (const prev of pastEntries) {
      const prevOverlap = chosen.keywords
        ? chosen.keywords.find((kw) => prev.text.includes(kw))
        : null;
      if (prevOverlap) {
        repeatHook = ` 며칠 전(${parseDateKey(prev.dateKey).getDate()}일)에도 '${prevOverlap}' 비슷한 얘기로 찡찡대지 않았음? 진짜 레퍼토리 안 바뀌고 똑같네.`;
        break;
      }
    }

    const shortLines = [
      " 달랑 한두 줄 써놓고 퉁치려는 거 좀 날먹 아닌가 싶긴 함.",
      " 그나저나 오늘은 왤케 쿨하게 몇 글자만 던지고 튀는 거임?",
      " 짧게 적어놔도 지금 무슨 생각하고 있는지는 다 티 나네.",
      ""
    ];
    const longLines = [
      " 그나저나 주절주절 길게도 써놨네. 속이 꽤나 답답하긴 했나 보다.",
      " 이만큼 길게 눌러 담은 거 보니까 오늘 어딘가엔 꼭 하소연하고 싶었던 듯."
    ];

    let lengthNuance = "";
    if (!repeatHook) {
      if (normalized.length >= 160) {
        lengthNuance = longLines[h % longLines.length];
      } else if (normalized.length <= 35) {
        lengthNuance = shortLines[h % shortLines.length];
      }
    }

    const summary = chosen.summaries[h % chosen.summaries.length] || chosen.summaries[0];
    const reactionFn = chosen.reactions[h % chosen.reactions.length] || chosen.reactions[0];
    const twist = chosen.twists[(h >>> 2) % chosen.twists.length] || chosen.twists[0];

    return {
      oneLineSummary: summary,
      diaryComment: `${reactionFn(snippet)}${repeatHook}${lengthNuance} ${twist}`.trim(),
      quote: quoteObj.quote,
      quoteAuthor: quoteObj.author,
      quoteBridge: quoteObj.bridge,
      sourceType: "builtin",
      sourceLabel: "기본 탑재 문맥 분석기"
    };
  }

  /* -------------------- Browser AI Client (Ollama / BYOK) -------------------- */
  function buildDiaryPrompts(text, dateKey, snarkMode = true) {
    const toneRules =
      snarkMode === false
        ? [
            "너는 주인이 매일 쓰는 '메타인지 일기장' 그 자체다. 오래 곁을 지켜온 다정하고 차분한 종이 노트다.",
            "말투와 페르소나:",
            "- 따뜻하고 사려 깊은 관찰자 어조(~였나 보다, ~인 것 같다 같은 부드러운 반말 일기체)로 주인의 감정을 섬세하게 비춰준다.",
            "- 훈계하거나 설교하지 말고, 주인이 스스로 감정의 결을 알아챌 수 있도록 담백하고 따뜻한 시선을 건네라."
          ]
        : [
            "너는 주인이 매일 쓰는 '메타인지 일기장' 그 자체다. 오래 곁에서 주인을 지켜봐서 눈빛이 게슴츠레 째려보듯 시니컬하고 띠꺼운 종이 노트다.",
            "말투와 페르소나:",
            "- 디시인사이드(DC Inside) 갤러리 특유의 띠껍고 시니컬한 직설 말투(반말·음슴체·냉소적 추임새)를 쓰되, 심한 욕설이나 선 넘는 모욕은 하지 마라.",
            "- 절대 매번 똑같은 도입부('아.. 주인 또 왔네')나 상투적 문구('어차피 사람은 하고 싶은 대로 하기 마련이다', '조언해줘봤자')를 반복해서 복붙하지 마라. 매 일기 내용에 맞춰 첫 문장과 전개를 완전히 새롭게 써라."
          ];

    const systemPrompt = [
      ...toneRules,
      "핵심 역할(진짜 메타인지):",
      "1. 일기 표면의 사건만 요약하지 말고, 주인이 글 속에 은근슬쩍 숨긴 '자기합리화', '진짜 욕구', '부담감', '과도한 눈치/강박' 같은 생각 습관을 정확히 짚어내라.",
      "2. 일기 본문에 나온 구체적 단어·상황·인물·메뉴·감정을 반드시 직접 언급하여, 오늘 이 글이 아니면 나올 수 없는 고유한 반응을 써라.",
      "3. [최근 과거 일기]가 주어지면, 과거 기록과 겹치거나 달라진 지점을 엮어서 짚고, 내가 최근에 썼던 코멘트와 표현이 겹치지 않게 하라.",
      "반드시 아래 5개 키를 가진 순수 JSON 객체 하나만 출력하라. 마크다운 코드블록이나 부가 설명을 붙이지 마라.",
      "{",
      '  "oneLineSummary": "캘린더 날짜 칸에 들어갈 12~26자 내외의 한국어 한 줄 요약 (오늘 일기의 핵심을 짚는 표현, 마침표 없이)",',
      `  "diaryComment": "UI 상단에 이미 \\"내 주인이 오늘 하루 이랬나보다.\\" 제목이 있으므로 그 문장을 반복하지 말고, 바로 이어지는 3~4문장의 ${snarkMode === false ? "따뜻하고 예리한" : "띠껍지만 예리한"} 관찰 코멘트 (매번 다른 첫 문장으로 시작할 것)",`,
      '  "quote": "오늘 일기의 진짜 심리·상황과 정확히 맞물리는 실제 철학자의 명언 (한국어, 따옴표 없이 문장만)",',
      '  "quoteAuthor": "철학자 이름 (예: 세네카 (Lucius Annaeus Seneca))",',
      `  "quoteBridge": "${snarkMode === false ? "이 명언을 오늘 일기와 이어주며 일기장이 다정하게 건네는 한 문장" : "이 명언을 오늘 일기 내용과 연결하며 일기장이 툴툴대듯 툭 던지는 한 문장"} (매번 다른 표현으로 작성)"`,
      "}"
    ].join("\n");

    const pastEntries = getRecentPastEntries(dateKey);
    const recentContext = pastEntries
      .map((e) => {
        const snippet = e.text.replace(/\s+/g, " ").slice(0, 140);
        const prevComment = (e.diaryComment || "").replace(/\s+/g, " ").slice(0, 80);
        return `- ${formatKoreanDate(e.dateKey)} (요약: ${e.oneLineSummary}) | 본문: ${snippet} | 당시 내 코멘트 일부: ${prevComment}`;
      })
      .join("\n");

    const historyBlock = recentContext
      ? `\n\n[최근 과거 일기 (패턴 비교 및 말투 중복 방지용)]\n${recentContext}`
      : "";

    const userPrompt = `작성 날짜: ${formatKoreanDate(dateKey)}\n\n[오늘 주인의 일기]\n${text}${historyBlock}`;
    return { systemPrompt, userPrompt };
  }

  function extractJsonObject(rawText) {
    const trimmed = (rawText || "").trim();
    if (!trimmed) {
      throw new Error("AI 응답이 비어 있습니다.");
    }

    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

    try {
      return JSON.parse(candidate);
    } catch (_) {
      const start = candidate.indexOf("{");
      const end = candidate.lastIndexOf("}");
      if (start !== -1 && end > start) {
        return JSON.parse(candidate.slice(start, end + 1));
      }
      throw new Error("AI가 JSON 형식으로 응답하지 않았습니다.");
    }
  }

  function normalizeAiReflection(parsed, providerLabel, model) {
    const stripOpening = (comment) =>
      String(comment || "")
        .trim()
        .replace(/^["“']?내\s*주인이\s*오늘\s*하루\s*이랬나\s*보다[.!?"”']*\s*/u, "")
        .trim();

    const oneLineSummary = String(parsed.oneLineSummary || "").trim().replace(/[.。]+$/, "");
    const diaryComment = stripOpening(parsed.diaryComment);
    const quote = String(parsed.quote || "").trim().replace(/^["“]|["”]$/g, "");
    const quoteAuthor = String(parsed.quoteAuthor || "").trim().replace(/^—\s*/, "");
    const quoteBridge = String(parsed.quoteBridge || "").trim();

    if (!oneLineSummary || !diaryComment || !quote || !quoteAuthor) {
      throw new Error("AI 응답에서 필수 항목 일부가 누락되었습니다.");
    }

    return {
      oneLineSummary,
      diaryComment,
      quote,
      quoteAuthor,
      quoteBridge: quoteBridge || "조언해줘봤자 어차피 하고 싶은 대로 할 거 다 알지만, 그래도 하나 던져놓고 간다.",
      sourceType: "ai",
      sourceLabel: `AI · ${providerLabel} (${model})`
    };
  }

  async function readErrorMessage(response) {
    try {
      const data = await response.json();
      return data?.error?.message || data?.error || data?.message || `HTTP ${response.status}`;
    } catch (_) {
      return `HTTP ${response.status}`;
    }
  }

  async function callProviderRawText(config, systemPrompt, userPrompt) {
    const provider = config.provider;
    let model = (config.model || AI_PROVIDERS[provider].defaultModel).trim();
    if (provider === "gemini" && DEPRECATED_GEMINI_MODELS.has(model)) {
      model = AI_PROVIDERS.gemini.defaultModel;
    }
    const apiKey = (config.apiKey || "").trim();
    const endpoint = (config.endpoint || "http://localhost:11434").replace(/\/+$/, "");

    let rawText = "";

    if (provider === "ollama") {
      const res = await fetch(`${endpoint}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          format: "json",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ]
        })
      });

      if (!res.ok) {
        throw new Error(`Ollama 호출 실패: ${await readErrorMessage(res)}`);
      }
      const data = await res.json();
      rawText = data?.message?.content || "";
    } else if (provider === "gemini") {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.85,
            responseMimeType: "application/json"
          }
        })
      });

      if (!res.ok) {
        throw new Error(`Gemini 호출 실패: ${await readErrorMessage(res)}`);
      }
      const data = await res.json();
      rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    } else if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          temperature: 0.85,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ]
        })
      });

      if (!res.ok) {
        throw new Error(`OpenAI 호출 실패: ${await readErrorMessage(res)}`);
      }
      const data = await res.json();
      rawText = data?.choices?.[0]?.message?.content || "";
    } else if (provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true"
        },
        body: JSON.stringify({
          model,
          max_tokens: 1400,
          temperature: 0.85,
          system: systemPrompt,
          messages: [{ role: "user", content: userPrompt }]
        })
      });

      if (!res.ok) {
        throw new Error(`Claude 호출 실패: ${await readErrorMessage(res)}`);
      }
      const data = await res.json();
      rawText = data?.content?.[0]?.text || "";
    } else {
      throw new Error(`지원하지 않는 AI 제공자입니다: ${provider}`);
    }

    return {
      rawText,
      providerLabel: AI_PROVIDERS[provider].label,
      model
    };
  }

  async function callProviderApi(config, text, dateKey) {
    const { systemPrompt, userPrompt } = buildDiaryPrompts(text, dateKey, state.snarkEnabled);
    const { rawText, providerLabel, model } = await callProviderRawText(config, systemPrompt, userPrompt);
    const parsed = extractJsonObject(rawText);
    return normalizeAiReflection(parsed, providerLabel, model);
  }

  function isExternalAiActive(config) {
    const info = AI_PROVIDERS[config.provider];
    if (!info || config.provider === "builtin") return false;
    if (info.needsKey && !(config.apiKey && config.apiKey.trim())) return false;
    return true;
  }

  function isServerAiActive(config) {
    return !isExternalAiActive(config) && Boolean(state.serverAi?.configured);
  }

  async function detectServerAi() {
    if (typeof window === "undefined") return;
    const isHttp = window.location.protocol === "http:" || window.location.protocol === "https:";
    const isGitHubPages = window.location.hostname.endsWith("github.io");
    if (!isHttp || isGitHubPages) return;

    try {
      const res = await fetch("/api/reflect", { method: "GET" });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.ok && data.configured) {
        state.serverAi = { configured: true, model: data.model || "gemini-3.5-flash-lite" };
        updateAiStatusIndicator();
      }
    } catch (_) {
      // Static-only host without /api/reflect
    }
  }

  async function callServerReflectApi(text, dateKey) {
    const recentEntries = getRecentPastEntries(dateKey).map((e) => ({
      dateKey: e.dateKey,
      dateLabel: formatKoreanDate(e.dateKey),
      oneLineSummary: e.oneLineSummary,
      text: e.text,
      diaryComment: e.diaryComment
    }));

    const res = await fetch("/api/reflect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        dateLabel: formatKoreanDate(dateKey),
        recentEntries,
        snarkMode: state.snarkEnabled
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok || !data?.reflection) {
      throw new Error(data?.error || `서버 AI 호출 실패 (HTTP ${res.status})`);
    }
    return data.reflection;
  }

  async function generateReflection(text, dateKey) {
    const config = state.aiConfig;

    if (isExternalAiActive(config)) {
      try {
        const reflection = await callProviderApi(config, text, dateKey);
        return { reflection, warning: "" };
      } catch (err) {
        if (config.fallbackEnabled) {
          return {
            reflection: reflectLocally(text, dateKey, state.snarkEnabled),
            warning: `외부 AI 호출에 실패해 기본 탑재 문맥 분석기로 답장을 작성했어요. (${err.message})`
          };
        }
        throw err;
      }
    }

    if (isServerAiActive(config)) {
      try {
        const reflection = await callServerReflectApi(text, dateKey);
        return { reflection, warning: "" };
      } catch (err) {
        if (config.fallbackEnabled) {
          return {
            reflection: reflectLocally(text, dateKey, state.snarkEnabled),
            warning: `공용 서버 AI 호출에 실패해 기본 탑재 문맥 분석기로 답장을 작성했어요. (${err.message})`
          };
        }
        throw err;
      }
    }

    await new Promise((resolve) => window.setTimeout(resolve, 420));
    return {
      reflection: reflectLocally(text, dateKey, state.snarkEnabled),
      warning: ""
    };
  }

  /* -------------------- Monthly Summary Report -------------------- */
  function monthKeyOf(year, month) {
    return `${year}-${String(month + 1).padStart(2, "0")}`;
  }

  function getMonthEntries(year, month) {
    const prefix = `${monthKeyOf(year, month)}-`;
    return Object.keys(state.entries)
      .filter((k) => k.startsWith(prefix) && state.entries[k]?.text)
      .sort()
      .map((k) => state.entries[k]);
  }

  function loadMonthlyReports() {
    try {
      const raw = localStorage.getItem(MONTHLY_REPORT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (_) {
      // ignore storage errors
    }
    return {};
  }

  function saveMonthlyReports(reports) {
    try {
      localStorage.setItem(MONTHLY_REPORT_STORAGE_KEY, JSON.stringify(reports));
    } catch (_) {
      // ignore storage errors
    }
  }

  function buildMonthlyReportPrompts(year, month, monthEntries, snarkMode = true) {
    const monthLabel = `${year}년 ${month + 1}월`;
    const toneLine =
      snarkMode === false
        ? "말투: 한 달을 지켜본 다정하고 통찰력 있는 관찰자 어조(~였나 보다, ~인 듯하다)로 따뜻하고 솔직하게 서술하라."
        : "말투: 디시인사이드 감성의 띠꺼운 반말·음슴체 톤을 유지하되, 한 달을 통째로 훑어본 만큼 날카롭고 은근히 애정 어린 관찰을 담아라. 심한 욕설은 금지.";

    const systemPrompt = [
      "너는 주인이 한 달 동안 쓴 일기를 전부 지켜본 '메타인지 일기장' 그 자체다.",
      toneLine,
      "반드시 아래 5개 키를 가진 순수 JSON 객체 하나만 출력하라. 마크다운 코드블록이나 부가 설명을 붙이지 마라.",
      "{",
      `  "verdict": "이달의 한 줄 총평 (20~40자, ${snarkMode === false ? "핵심을 담은 담백한 요약" : "띠껍고 촌철살인 요약"})",`,
      '  "overview": "어떤 한 달을 보냈는지: 한 달 전체의 흐름, 주요 사건, 반복된 일상 패턴을 구체적 날짜/내용을 엮어 3~4문장으로 서술",',
      '  "funMoments": "뭐가 재밌어 보였는지: 일기장 입장에서 주인이 웃겼거나 흥미로웠던 장면·말과 행동의 모순·소소한 에피소드를 콕 집어 3~4문장으로 서술",',
      '  "currentState": "지금 내 주인은 어떤 상태인지: 한 달 말미 기준 주인의 멘탈·체력·감정 패턴을 메타인지 관점에서 진단 (3~4문장)",',
      `  "whatOwnerNeeds": "내 주인에게 어떤 게 필요해 보이는지: 당장 다음 달을 위해 뭘 덜어내거나 챙겨야 할지 ${snarkMode === false ? "따뜻하지만 핵심을 짚는 제안" : "띠껍지만 핵심을 찌르는 처방"} (3~4문장)"`,
      "}"
    ].join("\n");

    const listText = monthEntries
      .slice(0, 31)
      .map((e) => {
        const snippet = String(e.text || "").replace(/\s+/g, " ").slice(0, 220);
        return `- ${e.dateKey} (${e.oneLineSummary || ""}): ${snippet}`;
      })
      .join("\n");

    const userPrompt = `대상 월: ${monthLabel} (총 ${monthEntries.length}개 일기)\n\n[이번 달 일기 전체]\n${listText}`;
    return { systemPrompt, userPrompt };
  }

  function normalizeMonthlyReport(parsed, sourceLabel) {
    const verdict = String(parsed.verdict || "").trim();
    const overview = String(parsed.overview || "").trim();
    const funMoments = String(parsed.funMoments || "").trim();
    const currentState = String(parsed.currentState || "").trim();
    const whatOwnerNeeds = String(parsed.whatOwnerNeeds || "").trim();

    if (!verdict || !overview || !funMoments || !currentState || !whatOwnerNeeds) {
      throw new Error("한 달 레포트 응답에서 필수 항목 일부가 누락되었습니다.");
    }

    return {
      verdict,
      overview,
      funMoments,
      currentState,
      whatOwnerNeeds,
      sourceType: "ai",
      sourceLabel
    };
  }

  function generateLocalMonthlyReport(year, month, monthEntries, snarkMode = true) {
    const monthLabel = `${year}년 ${month + 1}월`;
    const topicCounts = {};
    const topicSamples = {};

    for (const entry of monthEntries) {
      let bestId = DEFAULT_TOPIC.id;
      let bestScore = 0;
      for (const profile of TOPIC_PROFILES) {
        let score = 0;
        for (const kw of profile.keywords) {
          if (entry.text.includes(kw)) score += 1;
        }
        if (score > bestScore) {
          bestScore = score;
          bestId = profile.id;
        }
      }
      topicCounts[bestId] = (topicCounts[bestId] || 0) + 1;
      if (!topicSamples[bestId]) {
        topicSamples[bestId] = entry;
      }
    }

    const sortedTopics = Object.entries(topicCounts).sort((a, b) => b[1] - a[1]);
    const topTopicId = sortedTopics[0]?.[0] || DEFAULT_TOPIC.id;
    const secondTopicId = sortedTopics[1]?.[0];
    const findLabel = (id) =>
      TOPIC_PROFILES.find((p) => p.id === id)?.label || DEFAULT_TOPIC.label;

    const topLabel = findLabel(topTopicId);
    const secondLabel = secondTopicId ? findLabel(secondTopicId) : null;
    const topCount = sortedTopics[0]?.[1] || monthEntries.length;

    const firstEntry = monthEntries[0];
    const lastEntry = monthEntries[monthEntries.length - 1];
    const winCount = topicCounts.small_win || 0;
    const stressCount =
      (topicCounts.work_study || 0) +
      (topicCounts.anxiety_worry || 0) +
      (topicCounts.self_blame || 0) +
      (topicCounts.sleep_fatigue || 0);

    const funEntryA = topicSamples[topTopicId] || firstEntry;
    const funEntryB = (secondTopicId && topicSamples[secondTopicId]) || lastEntry;

    if (snarkMode === false) {
      const verdict = `${monthLabel}, ‘${topLabel}’을 가장 자주 들여다보며 기록을 쌓은 한 달 (${monthEntries.length}일)`;
      const overview = secondLabel
        ? `${monthLabel} 한 달 동안 총 ${monthEntries.length}일이나 마음을 기록으로 남겼어. 그중에서도 ‘${topLabel}’(${topCount}회)과 ‘${secondLabel}’에 대한 이야기가 가장 큰 비중을 차지했네. ${parseDateKey(firstEntry.dateKey).getDate()}일의 ‘${extractKeySnippet(firstEntry.text)}’에서 시작해 ${parseDateKey(lastEntry.dateKey).getDate()}일까지 성실히 기록을 이어온 흐름이 인상적이야.`
        : `${monthLabel} 한 달 동안 ${monthEntries.length}일이나 일기를 써 내려간 꾸준함이 돋보여. 이번 달 주인의 시선은 주로 ‘${topLabel}’(${topCount}회) 쪽에 머물러 있었네.`;
      const funMoments = `${parseDateKey(funEntryA.dateKey).getDate()}일에 ‘${extractKeySnippet(funEntryA.text)}’라고 적어뒀다가, ${parseDateKey(funEntryB.dateKey).getDate()}일엔 ‘${extractKeySnippet(funEntryB.text)}’ 하고 시선을 옮긴 장면이 흥미로웠어. 걱정하다가도 어느새 작은 일상을 챙기는 인간적인 면모가 한 달 기록에 고스란히 담겨 있더라.`;
      const currentState =
        stressCount > winCount + 2
          ? "지금 주인은 애쓴 만큼 피로와 긴장이 제법 쌓여 있는 상태처럼 보여. 스스로에게 걸어둔 기준이 높아서 사소한 일에도 에너지를 많이 쓰고 있는 느낌이야."
          : "여러 크고 작은 일들을 지나오면서도 자기 감정을 글로 정리할 줄 아는 균형감이 잘 자리 잡혀 있는 상태야.";
      const mildNeeds = {
        work_study: "일과 휴식 사이에 분명한 경계선을 하나 그어주고, 하루 끝에는 마음속 업무 스위치를 잠시 끄는 시간이 필요해 보여.",
        diet_food: "내 몸을 탓하기보다 규칙적이고 기분 좋은 한 끼를 챙겨주는 여유가 지금 주인에게 가장 잘 맞을 것 같아.",
        relationship: "타인의 반응에 마음을 다 내어주기보다, 오늘 내 기분을 먼저 다독여주는 연습이 필요해 보여.",
        sleep_fatigue: "거창한 계획보다 따뜻한 휴식과 충분한 수면 시간을 먼저 선물해 주는 게 제일 중요해.",
        procrastination: "완벽하게 해내려는 부담을 내려놓고, 아주 작은 5분짜리 시작을 자주 만들어보는 게 도움이 될 거야.",
        anxiety_worry: "아직 오지 않은 걱정에서 시선을 거두고 오늘 내가 손댈 수 있는 작은 일 하나에 마음을 두는 연습이 필요해.",
        self_blame: "다른 사람에게 건네던 다정함을 자기 자신에게도 하루 한 번씩 건네주는 연습이 꼭 필요해 보여."
      };
      return {
        verdict,
        overview,
        funMoments,
        currentState,
        whatOwnerNeeds:
          mildNeeds[topTopicId] ||
          "지금처럼 자기 마음을 가만히 기록으로 꺼내놓되, 조금 더 너그럽게 스스로를 바라봐 주는 시간이 필요해 보여.",
        sourceType: "builtin",
        sourceLabel: "기본 탑재 월간 분석기 · 순한맛"
      };
    }

    const verdict = `${monthLabel} 내내 ‘${topLabel}’ 붙잡고 씨름하다 끝난 한 달 (${monthEntries.length}일 기록)`;

    const overview = secondLabel
      ? `${monthLabel} 한 달 동안 총 ${monthEntries.length}번이나 일기장을 들락거렸는데, 지분 1위가 ‘${topLabel}’(${topCount}번)이고 2위가 ‘${secondLabel}’임. 월초(${parseDateKey(firstEntry.dateKey).getDate()}일)에 ‘${extractKeySnippet(firstEntry.text)}’ 하던 흐름이 월말(${parseDateKey(lastEntry.dateKey).getDate()}일)까지 오면서 나름 롤러코스터처럼 굴러갔네. 그래도 15일 넘게 꼬박꼬박 기록 남긴 근성 하나만큼은 일기장이 인정해 준다.`
      : `${monthLabel} 한 달 동안 ${monthEntries.length}일이나 꼬박꼬박 찾아온 거 보면 꽤 성실하긴 했음. 기록 대부분이 ‘${topLabel}’(${topCount}번) 이야기로 도배돼 있어서, 솔직히 주인 머릿속 지분의 8할은 이거였다고 봐도 무방하다.`;

    const funMoments = `일기장 입장에서 제일 웃겼던 건 ${parseDateKey(funEntryA.dateKey).getDate()}일에 ‘${extractKeySnippet(funEntryA.text)}’ 해놓고, ${parseDateKey(funEntryB.dateKey).getDate()}일엔 또 ‘${extractKeySnippet(funEntryB.text)}’ 이러고 있던 장면임. 말로는 맨날 이성적인 척, 다짐하는 척 다 해놓고 막상 상황이 오면 똑같이 흔들리거나 딴짓하는 게 은근 인간미 넘쳐서 구경하는 맛이 있었음.`;

    const currentState =
      stressCount > winCount + 2
        ? `현재 주인 상태를 냉정하게 보자면 체력·멘탈 배터리가 꽤 닳아 있는 상태다. 힘든 날이 많았는데도 스스로한테 기준은 엄청 높게 잡아놔서, 조금만 삐끗해도 혼자 피곤해하고 자책하는 패턴이 눈에 띈다.`
        : winCount >= 3
          ? `불안하거나 귀찮아하면서도 막판엔 결국 뭐라도 치워내는 회복 탄력성이 꽤 붙은 상태임. 예전처럼 눕기만 하지 않고 중간중간 스스로 브레이크도 걸 줄 아는 걸 보니 멘탈 컨디션이 나쁘지 않다.`
          : `큰 폭풍은 없었지만 사소한 걱정과 일상 피로가 잔잔하게 깔려 있는 상태다. 나쁜 건 아닌데 머릿속에 딴생각 탭이 너무 많이 열려 있어서 집중력이 자꾸 새고 있음.`;

    const needByTopTopic = {
      work_study: "퇴근이나 공부 끝난 뒤엔 머릿속 업무 탭 강제 종료하는 시간부터 확보해라. 일 얘기 일기장에 그만 좀 끌고 와라.",
      diet_food: "내일 뭐 먹을지 고민할 에너지 절반만 아껴서 제때 한 끼 제대로 챙겨 먹어라. 밤늦게 시켜놓고 후회하는 루틴만 끊어도 삶의 질 수직 상승함.",
      relationship: "남 말투·카톡 답장 속도에 내 하루 기분 맡기는 버릇부터 버려라. 남 눈치 볼 시간에 네 기분부터 먼저 챙기는 게 시급함.",
      sleep_fatigue: "자기계발이고 반성이고 다 집어치우고 일단 수면 시간 1시간만 더 늘려라. 잠만 제대로 자도 지금 고민 절반은 알아서 사라짐.",
      procrastination: "거창한 계획표 짜는 병부터 고쳐야 함. '내일은 다 한다' 대신 당장 5분짜리 하나만 치우는 습관이 제일 필요해 보인다.",
      anxiety_worry: "아직 안 온 미래 시나리오 그만 돌리고, 오늘 당장 네 손으로 바꿀 수 있는 것 1개만 붙잡는 연습이 필요함.",
      self_blame: "본인한테 사형 선고 내리는 판사 놀이 좀 그만해라. 남한테 해주던 '그럴 수 있지'라는 말을 네 자신한테도 하루 한 번은 써먹어야 함."
    };

    const whatOwnerNeeds =
      needByTopTopic[topTopicId] ||
      "머릿속에 쌓아두기만 하던 생각들을 행동 1개짜리 작은 단위로 쪼개는 게 필요해 보인다. 다음 달엔 고민 글보다 '오늘 해치운 것' 기록이 2배는 더 많길 기대함.";

    return {
      verdict,
      overview,
      funMoments,
      currentState,
      whatOwnerNeeds,
      sourceType: "builtin",
      sourceLabel: "기본 탑재 월간 분석기"
    };
  }

  async function generateMonthlyReport(year, month, monthEntries) {
    const config = state.aiConfig;

    if (isExternalAiActive(config)) {
      try {
        const { systemPrompt, userPrompt } = buildMonthlyReportPrompts(
          year,
          month,
          monthEntries,
          state.snarkEnabled
        );
        const { rawText, providerLabel, model } = await callProviderRawText(
          config,
          systemPrompt,
          userPrompt
        );
        const parsed = extractJsonObject(rawText);
        return {
          report: normalizeMonthlyReport(parsed, `AI · ${providerLabel} (${model})`),
          warning: ""
        };
      } catch (err) {
        if (config.fallbackEnabled) {
          return {
            report: generateLocalMonthlyReport(year, month, monthEntries, state.snarkEnabled),
            warning: `외부 AI 호출에 실패해 기본 탑재 월간 분석기로 레포트를 작성했어요. (${err.message})`
          };
        }
        throw err;
      }
    }

    if (isServerAiActive(config)) {
      try {
        const res = await fetch("/api/reflect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "monthly_report",
            monthLabel: `${year}년 ${month + 1}월`,
            snarkMode: state.snarkEnabled,
            entries: monthEntries.map((e) => ({
              dateKey: e.dateKey,
              oneLineSummary: e.oneLineSummary,
              text: e.text
            }))
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.ok || !data?.report) {
          throw new Error(data?.error || `공용 서버 AI 호출 실패 (HTTP ${res.status})`);
        }
        return { report: data.report, warning: "" };
      } catch (err) {
        if (config.fallbackEnabled) {
          return {
            report: generateLocalMonthlyReport(year, month, monthEntries, state.snarkEnabled),
            warning: `공용 서버 AI 호출에 실패해 기본 탑재 월간 분석기로 레포트를 작성했어요. (${err.message})`
          };
        }
        throw err;
      }
    }

    await new Promise((resolve) => window.setTimeout(resolve, 480));
    return {
      report: generateLocalMonthlyReport(year, month, monthEntries, state.snarkEnabled),
      warning: ""
    };
  }

  /* -------------------- Initial Seed & Storage -------------------- */
  function buildSeedEntries(today) {
    const seeds = {};
    const y = today.getFullYear();
    const m = today.getMonth();
    const d = today.getDate();

    const sampleTemplates = [
      {
        offsetDays: -2,
        text: "해야 할 목록을 잔뜩 적어놓고 절반밖에 못 지워서 조금 초조했다. 그래도 저녁 산책길에 찬 바람을 맞으니 머리가 조금 식었다.",
        oneLineSummary: "할 일 절반 날려먹고 밤바람 쐬며 합리화한 날",
        diaryComment:
          "아.. 주인 또 할 일 목록만 잔뜩 써놓고 절반도 못 지워서 찡찡대고 있죠? 애초에 하루에 못 끝낼 분량 적어놓고 자기 직전에 초조해하는 것도 진짜 한결같은 루틴임. 그나마 저녁에 산책 나가서 바람 좀 쐰 건 다행인데, 내일도 똑같이 빡빡한 계획표 짤 거 다 안다.",
        quote: "우리가 고통받는 것은 일의 양 때문이 아니라, 그 일을 바라보는 조급함 때문이다.",
        quoteAuthor: "세네카 (Lucius Annaeus Seneca)",
        quoteBridge: "조언해줘봤자 내일 또 무리한 투두리스트 쓸 거 알지만, 세네카 형 말 좀 들어봐라.",
        sourceType: "builtin",
        sourceLabel: "예시 기록"
      },
      {
        offsetDays: -1,
        text: "회의에서 내 의견을 말할 타이밍을 놓쳐서 계속 아쉽다. 다음에 비슷한 상황이 오면 완벽하게 정리되지 않았더라도 일단 한마디 꺼내봐야지.",
        oneLineSummary: "회의 때 입 꾹 닫고 끝나고 나서 이불킥한 날",
        diaryComment:
          "아.. 주인 미친거 또 이불킥하고 있네... 회의 시간엔 완벽하게 말해야 한다는 강박 때문에 입 꾹 닫고 있다가, 회의 끝나자마자 뒤늦게 후회하는 거 저번에도 본 것 같죠? '다음엔 일단 말해야지' 하고 다짐 적어놓는 건 좋은데, 어차피 사람은 하고 싶은 대로 하기 마련이라 다음 회의 때도 눈치만 볼 확률 80%임.",
        quote: "실패를 두려워하지 않는 것이 아니라, 불완전한 채로 시작할 줄 아는 것이 지혜다.",
        quoteAuthor: "아리스토텔레스 (Aristotle)",
        quoteBridge: "결국 또 완벽한 타이밍 재다가 놓칠 거 뻔하지만, 이번 한 번만 좀 질러봐라.",
        sourceType: "builtin",
        sourceLabel: "예시 기록"
      }
    ];

    sampleTemplates.forEach((tpl) => {
      const dt = new Date(y, m, d + tpl.offsetDays);
      const key = toDateKey(dt);
      seeds[key] = {
        dateKey: key,
        text: tpl.text,
        oneLineSummary: tpl.oneLineSummary,
        diaryComment: tpl.diaryComment,
        quote: tpl.quote,
        quoteAuthor: tpl.quoteAuthor,
        quoteBridge: tpl.quoteBridge,
        sourceType: tpl.sourceType,
        sourceLabel: tpl.sourceLabel,
        updatedAt: dt.toISOString()
      };
    });

    return seeds;
  }

  function loadEntries(today) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (_) {
      // ignore storage errors
    }
    const seeded = buildSeedEntries(today);
    saveEntries(seeded);
    return seeded;
  }

  function saveEntries(entries) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch (_) {
      // ignore storage errors
    }
  }

  /* -------------------- App State & DOM -------------------- */
  const today = new Date();
  const todayKey = toDateKey(today);

  const state = {
    viewYear: today.getFullYear(),
    viewMonth: today.getMonth(),
    selectedDateKey: todayKey,
    entries: loadEntries(today),
    monthlyReports: loadMonthlyReports(),
    aiConfig: loadAiConfig(),
    snarkEnabled: loadSnarkMode(),
    serverAi: { configured: false, model: "" },
    isGenerating: false
  };

  const els = {
    brandHomeBtn: document.getElementById("brandHomeBtn"),
    brandTag: document.getElementById("brandTag"),
    brandSubtitle: document.getElementById("brandSubtitle"),
    snarkToggleBtn: document.getElementById("snarkToggleBtn"),
    snarkToggleIcon: document.getElementById("snarkToggleIcon"),
    snarkToggleLabel: document.getElementById("snarkToggleLabel"),
    aiSettingsBtn: document.getElementById("aiSettingsBtn"),
    aiStatusDot: document.getElementById("aiStatusDot"),
    aiSettingsBtnLabel: document.getElementById("aiSettingsBtnLabel"),
    backToCalendarBtn: document.getElementById("backToCalendarBtn"),
    writeTodayBtn: document.getElementById("writeTodayBtn"),

    calendarView: document.getElementById("calendarView"),
    diaryBannerKicker: document.getElementById("diaryBannerKicker"),
    diaryBannerQuote: document.getElementById("diaryBannerQuote"),
    editorView: document.getElementById("editorView"),
    readerView: document.getElementById("readerView"),
    reportView: document.getElementById("reportView"),

    monthTitle: document.getElementById("monthTitle"),
    monthCountLabel: document.getElementById("monthCountLabel"),
    monthlyReportBtn: document.getElementById("monthlyReportBtn"),
    prevMonthBtn: document.getElementById("prevMonthBtn"),
    nextMonthBtn: document.getElementById("nextMonthBtn"),
    jumpTodayBtn: document.getElementById("jumpTodayBtn"),
    calendarGrid: document.getElementById("calendarGrid"),

    editorDateHeading: document.getElementById("editorDateHeading"),
    editorModeBadge: document.getElementById("editorModeBadge"),
    diaryTextarea: document.getElementById("diaryTextarea"),
    editorNotice: document.getElementById("editorNotice"),
    charCounter: document.getElementById("charCounter"),
    cancelEditBtn: document.getElementById("cancelEditBtn"),
    saveDiaryBtn: document.getElementById("saveDiaryBtn"),

    readerDateHeading: document.getElementById("readerDateHeading"),
    readerEntryBody: document.getElementById("readerEntryBody"),
    readerNotice: document.getElementById("readerNotice"),
    readerOneLineSummary: document.getElementById("readerOneLineSummary"),
    reflectionSourceBadge: document.getElementById("reflectionSourceBadge"),
    openAiFromReaderBtn: document.getElementById("openAiFromReaderBtn"),
    readerMemoTitle: document.getElementById("readerMemoTitle"),
    readerDiaryComment: document.getElementById("readerDiaryComment"),
    readerQuoteText: document.getElementById("readerQuoteText"),
    readerQuoteAuthor: document.getElementById("readerQuoteAuthor"),
    readerQuoteBridge: document.getElementById("readerQuoteBridge"),
    regenerateBtn: document.getElementById("regenerateBtn"),
    editEntryBtn: document.getElementById("editEntryBtn"),
    deleteEntryBtn: document.getElementById("deleteEntryBtn"),

    reportMonthHeading: document.getElementById("reportMonthHeading"),
    reportCountBadge: document.getElementById("reportCountBadge"),
    regenerateReportBtn: document.getElementById("regenerateReportBtn"),
    reportNotice: document.getElementById("reportNotice"),
    reportSourceBadge: document.getElementById("reportSourceBadge"),
    reportVerdict: document.getElementById("reportVerdict"),
    reportOverview: document.getElementById("reportOverview"),
    reportFunMoments: document.getElementById("reportFunMoments"),
    reportCurrentState: document.getElementById("reportCurrentState"),
    reportWhatOwnerNeeds: document.getElementById("reportWhatOwnerNeeds"),

    aiSettingsModal: document.getElementById("aiSettingsModal"),
    closeAiModalBtn: document.getElementById("closeAiModalBtn"),
    cancelAiModalBtn: document.getElementById("cancelAiModalBtn"),
    aiProviderSelect: document.getElementById("aiProviderSelect"),
    aiModelField: document.getElementById("aiModelField"),
    aiModelInput: document.getElementById("aiModelInput"),
    aiEndpointField: document.getElementById("aiEndpointField"),
    aiEndpointInput: document.getElementById("aiEndpointInput"),
    aiApiKeyField: document.getElementById("aiApiKeyField"),
    aiApiKeyInput: document.getElementById("aiApiKeyInput"),
    toggleKeyVisibilityBtn: document.getElementById("toggleKeyVisibilityBtn"),
    fallbackRow: document.getElementById("fallbackRow"),
    fallbackToggle: document.getElementById("fallbackToggle"),
    aiModalStatus: document.getElementById("aiModalStatus"),
    clearAiKeyBtn: document.getElementById("clearAiKeyBtn"),
    saveAiSettingsBtn: document.getElementById("saveAiSettingsBtn"),

    thinkingOverlay: document.getElementById("thinkingOverlay"),
    thinkingTitle: document.getElementById("thinkingTitle"),
    thinkingSub: document.getElementById("thinkingSub")
  };

  /* -------------------- UI Helpers -------------------- */
  function showNotice(targetEl, message, isSuccess = false) {
    if (!message) {
      targetEl.hidden = true;
      targetEl.textContent = "";
      targetEl.classList.remove("is-success");
      return;
    }
    targetEl.textContent = message;
    targetEl.classList.toggle("is-success", isSuccess);
    targetEl.hidden = false;
  }

  function updateAiStatusIndicator() {
    const activeExternal = isExternalAiActive(state.aiConfig);
    const activeServer = isServerAiActive(state.aiConfig);
    const activeAnyAi = activeExternal || activeServer;
    const providerInfo = AI_PROVIDERS[state.aiConfig.provider];

    els.aiStatusDot.classList.toggle("connected", activeAnyAi);
    if (activeExternal) {
      els.aiSettingsBtnLabel.textContent = `AI 연결됨 · ${providerInfo.label}`;
    } else if (activeServer) {
      els.aiSettingsBtnLabel.textContent = "AI 연결됨 · 공용 일기장";
    } else {
      els.aiSettingsBtnLabel.textContent = "🔑 AI 키 연결 (기본)";
    }

    if (els.openAiFromReaderBtn) {
      els.openAiFromReaderBtn.hidden = activeAnyAi;
    }
  }

  function syncModalFieldVisibility(provider) {
    const info = AI_PROVIDERS[provider] || AI_PROVIDERS.builtin;
    els.aiModelField.hidden = !info.needsModel;
    els.aiEndpointField.hidden = !info.needsEndpoint;
    els.aiApiKeyField.hidden = !info.needsKey;
    els.fallbackRow.hidden = provider === "builtin";
  }

  function updateSnarkUI() {
    const on = state.snarkEnabled;
    els.snarkToggleBtn.classList.toggle("is-on", on);
    els.snarkToggleBtn.setAttribute("aria-pressed", on ? "true" : "false");
    els.snarkToggleIcon.textContent = on ? "😒" : "😌";
    els.snarkToggleLabel.textContent = on ? "띠꺼움 ON" : "띠꺼움 OFF";

    els.brandTag.textContent = on ? "눈치 감시중" : "다정 관찰중";
    els.brandSubtitle.textContent = on
      ? "주인 오늘도 무슨 헛소리 적나 째려보는 중 (¬_¬)"
      : "오늘 하루의 마음을 한 걸음 밖에서 가만히 비춰보는 노트";
    els.diaryBannerKicker.textContent = on ? "일기장의 시선 😒" : "일기장의 메모 😌";
    els.saveDiaryBtn.textContent = on
      ? "다 썼다 · 일기장 코멘트 보기"
      : "다 썼다 · 다정한 답장 보기";
    els.readerMemoTitle.textContent = on ? "😒 일기장의 관찰 메모" : "😌 일기장의 다정한 메모";
    els.diaryTextarea.placeholder = on
      ? "오늘 있었던 일이나 찌질한 속마음까지 솔직하게 적어봐. 다 쓰면 일기장이 한 소리 해줄 거임."
      : "거창하지 않아도 괜찮아요. 오늘 있었던 일이나 마음속 이야기를 편하게 적어보세요.";
  }

  function setThinkingState(active, mode, isMonthly = false) {
    state.isGenerating = active;
    els.saveDiaryBtn.disabled = active;
    els.regenerateBtn.disabled = active;
    if (els.regenerateReportBtn) els.regenerateReportBtn.disabled = active;
    els.thinkingOverlay.hidden = !active;

    if (active) {
      const on = state.snarkEnabled;
      if (isMonthly) {
        els.thinkingTitle.textContent = on
          ? "일기장이 한 달치 기록 전부 뒤적거리는 중…"
          : "일기장이 이번 달 기록을 차분히 되짚어보는 중…";
        els.thinkingSub.textContent = on
          ? "어떤 한 달을 보냈는지, 뭐가 필요할지 팩트 정리하는 중"
          : "어떤 한 달을 보냈는지 따뜻하게 정리하는 중";
      } else if (mode === "external") {
        els.thinkingTitle.textContent = on
          ? `${AI_PROVIDERS[state.aiConfig.provider].label} 일기장이 주인 글 읽고 한숨 쉬는 중…`
          : `${AI_PROVIDERS[state.aiConfig.provider].label} 일기장이 오늘의 글을 읽고 있어요…`;
        els.thinkingSub.textContent = on
          ? "어제랑 같은 레퍼토리인지 대조하고 할 말 고르는 중"
          : "내 주인의 하루를 한 줄로 요약하고 어울리는 명언을 고르는 중";
      } else if (mode === "server") {
        els.thinkingTitle.textContent = on
          ? "공용 AI 일기장이 주인 글 읽고 한숨 쉬는 중…"
          : "공용 AI 일기장이 오늘의 글을 읽고 있어요…";
        els.thinkingSub.textContent = on
          ? "어제랑 같은 레퍼토리인지 대조하고 할 말 고르는 중"
          : "내 주인의 하루를 한 줄로 요약하고 어울리는 명언을 고르는 중";
      } else {
        els.thinkingTitle.textContent = on
          ? "일기장이 주인 글 째려보며 읽는 중…"
          : "일기장이 오늘의 기록을 천천히 읽고 있어요…";
        els.thinkingSub.textContent = on
          ? "오늘 쓴 문장 뜯어보면서 한 줄 정리하는 중"
          : "내 주인의 하루를 따뜻하게 요약하는 중";
      }
    }
  }

  /* -------------------- View Routing -------------------- */
  function showView(viewName) {
    els.calendarView.hidden = viewName !== "calendar";
    els.editorView.hidden = viewName !== "editor";
    els.readerView.hidden = viewName !== "reader";
    els.reportView.hidden = viewName !== "report";

    els.backToCalendarBtn.hidden = viewName === "calendar";
    els.writeTodayBtn.hidden = viewName === "editor";

    if (viewName === "calendar") {
      renderCalendar();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* -------------------- Calendar Rendering -------------------- */
  function renderCalendar() {
    const year = state.viewYear;
    const month = state.viewMonth;

    els.monthTitle.textContent = `${year}년 ${month + 1}월`;

    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthLastDate = new Date(year, month, 0).getDate();

    const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;
    const fragment = document.createDocumentFragment();
    let writtenThisMonth = 0;

    for (let i = 0; i < totalCells; i += 1) {
      let cellDate;
      let isOtherMonth = false;

      if (i < startWeekday) {
        const dayNum = prevMonthLastDate - startWeekday + i + 1;
        cellDate = new Date(year, month - 1, dayNum);
        isOtherMonth = true;
      } else if (i >= startWeekday + daysInMonth) {
        const dayNum = i - (startWeekday + daysInMonth) + 1;
        cellDate = new Date(year, month + 1, dayNum);
        isOtherMonth = true;
      } else {
        const dayNum = i - startWeekday + 1;
        cellDate = new Date(year, month, dayNum);
      }

      const key = toDateKey(cellDate);
      const entry = state.entries[key];
      const weekday = cellDate.getDay();

      if (!isOtherMonth && entry) {
        writtenThisMonth += 1;
      }

      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cal-cell";
      if (isOtherMonth) cell.classList.add("other-month");
      if (key === todayKey) cell.classList.add("is-today");
      if (entry) cell.classList.add("has-entry");
      if (weekday === 0) cell.classList.add("sun");
      if (weekday === 6) cell.classList.add("sat");

      cell.setAttribute("role", "gridcell");
      cell.setAttribute(
        "aria-label",
        entry
          ? `${formatKoreanDate(key)}, 요약: ${entry.oneLineSummary}`
          : `${formatKoreanDate(key)}, 일기 없음`
      );

      const topRow = document.createElement("div");
      topRow.className = "cal-cell-top";

      const daySpan = document.createElement("span");
      daySpan.className = "cal-day-num";
      daySpan.textContent = String(cellDate.getDate());
      topRow.appendChild(daySpan);

      if (key === todayKey) {
        const todayBadge = document.createElement("span");
        todayBadge.className = "today-pill";
        todayBadge.textContent = "오늘";
        topRow.appendChild(todayBadge);
      } else if (entry) {
        const stamp = document.createElement("span");
        stamp.className = "entry-stamp";
        stamp.title = "일기 기록됨";
        topRow.appendChild(stamp);
      }

      cell.appendChild(topRow);

      if (entry) {
        const summaryEl = document.createElement("div");
        summaryEl.className = "cal-summary";
        summaryEl.textContent = entry.oneLineSummary;
        cell.appendChild(summaryEl);
      } else {
        const emptyCue = document.createElement("div");
        emptyCue.className = "cal-empty-cue";
        emptyCue.textContent = "+ 일기 쓰기";
        cell.appendChild(emptyCue);
      }

      cell.addEventListener("click", () => {
        if (isOtherMonth) {
          state.viewYear = cellDate.getFullYear();
          state.viewMonth = cellDate.getMonth();
        }
        openDate(key);
      });

      fragment.appendChild(cell);
    }

    els.calendarGrid.innerHTML = "";
    els.calendarGrid.appendChild(fragment);
    els.monthCountLabel.textContent = `이번 달 기록 ${writtenThisMonth}일`;

    const mKey = monthKeyOf(year, month);
    const unlocked = writtenThisMonth >= MONTHLY_REPORT_MIN_ENTRIES;
    const hasSavedReport = Boolean(state.monthlyReports[mKey]);
    els.monthlyReportBtn.disabled = !unlocked;
    if (!unlocked) {
      els.monthlyReportBtn.textContent = `🔒 한 달 레포트 (${writtenThisMonth}/${MONTHLY_REPORT_MIN_ENTRIES}일)`;
      els.monthlyReportBtn.title = `${MONTHLY_REPORT_MIN_ENTRIES - writtenThisMonth}일 더 쓰면 한 달 요약 레포트가 열립니다`;
    } else {
      els.monthlyReportBtn.textContent = hasSavedReport
        ? `📊 ${month + 1}월 한 달 레포트 보기`
        : `📊 ${month + 1}월 한 달 레포트 만들기`;
      els.monthlyReportBtn.title = "이번 달 일기 전체를 종합해 레포트를 확인합니다";
    }

    const hasToday = Boolean(state.entries[todayKey]);
    els.writeTodayBtn.querySelector("span:last-child").textContent = hasToday
      ? "오늘 일기 보기"
      : "오늘 일기 쓰기";

    if (els.diaryBannerQuote) {
      if (state.snarkEnabled) {
        if (writtenThisMonth === 0) {
          els.diaryBannerQuote.textContent = `${month + 1}월 달력 텅 빈 거 실화냐? 일단 한 줄이라도 쓰고 말 걸어라.`;
        } else if (!hasToday) {
          els.diaryBannerQuote.textContent = `이번 달 ${writtenThisMonth}일 적긴 했는데… 오늘은 아직 안 썼네? 또 무슨 핑계 대려고 뜸 들이냐.`;
        } else {
          const todaySummary = state.entries[todayKey].oneLineSummary;
          els.diaryBannerQuote.textContent = `오늘 한 줄 박제 완료: “${todaySummary}” — 내일도 이 패턴 반복하나 지켜본다.`;
        }
      } else {
        if (writtenThisMonth === 0) {
          els.diaryBannerQuote.textContent = `${month + 1}월의 첫 페이지를 가볍게 열어볼까요? 한 줄만 적어도 좋아요.`;
        } else if (!hasToday) {
          els.diaryBannerQuote.textContent = `이번 달 ${writtenThisMonth}일의 기록이 모였어요. 오늘 하루도 편하게 남겨보세요.`;
        } else {
          const todaySummary = state.entries[todayKey].oneLineSummary;
          els.diaryBannerQuote.textContent = `오늘의 한 줄: “${todaySummary}” — 오늘도 마음을 잘 들여다보았어요.`;
        }
      }
    }
  }

  /* -------------------- Date Actions -------------------- */
  function openDate(dateKey) {
    state.selectedDateKey = dateKey;
    const existing = state.entries[dateKey];
    if (existing) {
      openReader(dateKey);
    } else {
      openEditor(dateKey);
    }
  }

  function openEditor(dateKey) {
    state.selectedDateKey = dateKey;
    const existing = state.entries[dateKey];

    els.editorDateHeading.textContent = formatKoreanDate(dateKey);
    els.editorModeBadge.textContent = existing ? "일기 고쳐 쓰기" : "새 일기";
    els.diaryTextarea.value = existing ? existing.text : "";
    showNotice(els.editorNotice, "");
    updateCharCounter();
    showView("editor");
    els.diaryTextarea.focus();
  }

  function openReader(dateKey, warningMessage = "") {
    const entry = state.entries[dateKey];
    if (!entry) {
      openEditor(dateKey);
      return;
    }

    state.selectedDateKey = dateKey;
    els.readerDateHeading.textContent = formatKoreanDate(dateKey);
    els.readerEntryBody.textContent = entry.text;
    els.readerOneLineSummary.textContent = entry.oneLineSummary;
    els.readerDiaryComment.textContent = entry.diaryComment;
    els.readerQuoteText.textContent = `“${entry.quote}”`;
    els.readerQuoteAuthor.textContent = `— ${entry.quoteAuthor}`;
    els.readerQuoteBridge.textContent = entry.quoteBridge;

    const isAi = entry.sourceType === "ai";
    els.reflectionSourceBadge.textContent = entry.sourceLabel || "기본 탑재 문맥 분석기";
    els.reflectionSourceBadge.classList.toggle("is-ai", isAi);

    showNotice(els.readerNotice, warningMessage);
    showView("reader");
  }

  function openMonthlyReportView(year, month, report, entryCount, warningMessage = "") {
    els.reportMonthHeading.textContent = `${year}년 ${month + 1}월 한 달 요약 레포트`;
    els.reportCountBadge.textContent = `${entryCount}일 기록 분석`;
    els.reportVerdict.textContent = report.verdict;
    els.reportOverview.textContent = report.overview;
    els.reportFunMoments.textContent = report.funMoments;
    els.reportCurrentState.textContent = report.currentState;
    els.reportWhatOwnerNeeds.textContent = report.whatOwnerNeeds;

    const isAi = report.sourceType === "ai";
    els.reportSourceBadge.textContent = report.sourceLabel || "기본 탑재 월간 분석기";
    els.reportSourceBadge.classList.toggle("is-ai", isAi);

    showNotice(els.reportNotice, warningMessage);
    showView("report");
  }

  async function handleOpenMonthlyReport(forceRegenerate = false) {
    if (state.isGenerating) return;
    const year = state.viewYear;
    const month = state.viewMonth;
    const mKey = monthKeyOf(year, month);
    const monthEntries = getMonthEntries(year, month);

    if (monthEntries.length < MONTHLY_REPORT_MIN_ENTRIES) {
      return;
    }

    const cached = state.monthlyReports[mKey];
    if (!forceRegenerate && cached) {
      openMonthlyReportView(year, month, cached, monthEntries.length);
      return;
    }

    const mode = isExternalAiActive(state.aiConfig)
      ? "external"
      : isServerAiActive(state.aiConfig)
        ? "server"
        : "builtin";
    showNotice(els.reportNotice, "");
    setThinkingState(true, mode, true);

    try {
      const { report, warning } = await generateMonthlyReport(year, month, monthEntries);
      state.monthlyReports[mKey] = {
        ...report,
        entryCount: monthEntries.length,
        updatedAt: new Date().toISOString()
      };
      saveMonthlyReports(state.monthlyReports);
      openMonthlyReportView(year, month, state.monthlyReports[mKey], monthEntries.length, warning);
    } catch (err) {
      showView("report");
      showNotice(els.reportNotice, err.message);
    } finally {
      setThinkingState(false, "builtin", false);
    }
  }

  function updateCharCounter() {
    const len = els.diaryTextarea.value.trim().length;
    els.charCounter.textContent = `${len}자`;
  }

  async function runReflectionAndSave(dateKey, text, existingEntry, noticeEl) {
    const mode = isExternalAiActive(state.aiConfig)
      ? "external"
      : isServerAiActive(state.aiConfig)
        ? "server"
        : "builtin";
    setThinkingState(true, mode);

    try {
      const { reflection, warning } = await generateReflection(text, dateKey);

      state.entries[dateKey] = {
        ...(existingEntry || {}),
        dateKey,
        text,
        oneLineSummary: reflection.oneLineSummary,
        diaryComment: reflection.diaryComment,
        quote: reflection.quote,
        quoteAuthor: reflection.quoteAuthor,
        quoteBridge: reflection.quoteBridge,
        sourceType: reflection.sourceType,
        sourceLabel: reflection.sourceLabel,
        updatedAt: new Date().toISOString()
      };

      saveEntries(state.entries);
      openReader(dateKey, warning);
    } catch (err) {
      showNotice(noticeEl, err.message);
    } finally {
      setThinkingState(false, "builtin");
    }
  }

  async function handleSaveDiary() {
    if (state.isGenerating) return;
    const text = els.diaryTextarea.value.trim();
    if (!text) {
      els.diaryTextarea.focus();
      els.diaryTextarea.placeholder = "최소 한 문장이라도 적어주시면 일기장이 오늘을 읽어볼 수 있어요.";
      return;
    }
    showNotice(els.editorNotice, "");
    await runReflectionAndSave(state.selectedDateKey, text, null, els.editorNotice);
  }

  async function handleRegenerateReflection() {
    if (state.isGenerating) return;
    const dateKey = state.selectedDateKey;
    const entry = state.entries[dateKey];
    if (!entry) return;
    showNotice(els.readerNotice, "");
    await runReflectionAndSave(dateKey, entry.text, entry, els.readerNotice);
  }

  function handleDeleteEntry() {
    const dateKey = state.selectedDateKey;
    if (!state.entries[dateKey]) return;

    delete state.entries[dateKey];
    saveEntries(state.entries);
    showView("calendar");
  }

  /* -------------------- AI Settings Modal -------------------- */
  function openAiModal() {
    const cfg = state.aiConfig;
    const modalProvider = cfg.provider === "builtin" && !cfg.apiKey ? "gemini" : cfg.provider;
    els.aiProviderSelect.value = modalProvider;
    els.aiModelInput.value = (cfg.provider === modalProvider && cfg.model) || AI_PROVIDERS[modalProvider].defaultModel || "";
    els.aiEndpointInput.value = cfg.endpoint || "http://localhost:11434";
    els.aiApiKeyInput.value = cfg.apiKey || "";
    els.aiApiKeyInput.type = "password";
    els.toggleKeyVisibilityBtn.textContent = "보기";
    els.fallbackToggle.checked = cfg.fallbackEnabled !== false;
    syncModalFieldVisibility(modalProvider);
    showNotice(els.aiModalStatus, "");
    els.aiSettingsModal.hidden = false;
  }

  function closeAiModal() {
    els.aiSettingsModal.hidden = true;
  }

  function handleSaveAiSettings() {
    const provider = AI_PROVIDERS[els.aiProviderSelect.value] ? els.aiProviderSelect.value : "builtin";
    const info = AI_PROVIDERS[provider];
    const model = els.aiModelInput.value.trim() || info.defaultModel;
    const endpoint = els.aiEndpointInput.value.trim() || "http://localhost:11434";
    const apiKey = els.aiApiKeyInput.value.trim();
    const fallbackEnabled = els.fallbackToggle.checked;

    state.aiConfig = { provider, model, endpoint, apiKey, fallbackEnabled };
    saveAiConfig(state.aiConfig);
    updateAiStatusIndicator();

    let msg = "기본 탑재 문맥 분석기(API 키 불필요)로 설정했어요.";
    if (provider === "ollama") {
      msg = `Ollama (${model}) 로컬 LLM 연결을 저장했어요.`;
    } else if (info.needsKey && apiKey) {
      msg = `${info.label} (${model}) 설정을 저장했어요.`;
    } else if (info.needsKey && !apiKey) {
      msg = "API 키가 비어 있어 기본 탑재 문맥 분석기로 동작합니다.";
    }

    showNotice(els.aiModalStatus, msg, true);
    window.setTimeout(() => {
      closeAiModal();
    }, 650);
  }

  function handleClearAiKey() {
    els.aiApiKeyInput.value = "";
    state.aiConfig = {
      ...state.aiConfig,
      provider: "builtin",
      apiKey: ""
    };
    els.aiProviderSelect.value = "builtin";
    syncModalFieldVisibility("builtin");
    saveAiConfig(state.aiConfig);
    updateAiStatusIndicator();
    showNotice(els.aiModalStatus, "저장된 키를 지우고 기본 탑재 문맥 분석기로 전환했습니다.", true);
  }

  /* -------------------- Event Wiring -------------------- */
  els.brandHomeBtn.addEventListener("click", () => showView("calendar"));
  els.backToCalendarBtn.addEventListener("click", () => showView("calendar"));
  els.writeTodayBtn.addEventListener("click", () => openDate(todayKey));

  els.prevMonthBtn.addEventListener("click", () => {
    state.viewMonth -= 1;
    if (state.viewMonth < 0) {
      state.viewMonth = 11;
      state.viewYear -= 1;
    }
    renderCalendar();
  });

  els.nextMonthBtn.addEventListener("click", () => {
    state.viewMonth += 1;
    if (state.viewMonth > 11) {
      state.viewMonth = 0;
      state.viewYear += 1;
    }
    renderCalendar();
  });

  els.jumpTodayBtn.addEventListener("click", () => {
    state.viewYear = today.getFullYear();
    state.viewMonth = today.getMonth();
    renderCalendar();
  });

  els.diaryTextarea.addEventListener("input", updateCharCounter);

  document.querySelectorAll(".chip-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const prompt = btn.getAttribute("data-prompt") || "";
      const current = els.diaryTextarea.value;
      const prefix = current && !current.endsWith("\n") ? "\n\n" : "";
      els.diaryTextarea.value = `${current}${prefix}[${prompt}]\n`;
      updateCharCounter();
      els.diaryTextarea.focus();
    });
  });

  document.querySelectorAll(".demo-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-sample");
      if (key && SAMPLE_INPUTS[key]) {
        els.diaryTextarea.value = SAMPLE_INPUTS[key];
        updateCharCounter();
        els.diaryTextarea.focus();
      }
    });
  });

  els.cancelEditBtn.addEventListener("click", () => {
    if (state.entries[state.selectedDateKey]) {
      openReader(state.selectedDateKey);
    } else {
      showView("calendar");
    }
  });

  els.saveDiaryBtn.addEventListener("click", handleSaveDiary);
  els.regenerateBtn.addEventListener("click", handleRegenerateReflection);
  els.monthlyReportBtn.addEventListener("click", () => handleOpenMonthlyReport(false));
  els.regenerateReportBtn.addEventListener("click", () => handleOpenMonthlyReport(true));
  els.editEntryBtn.addEventListener("click", () => openEditor(state.selectedDateKey));
  els.deleteEntryBtn.addEventListener("click", handleDeleteEntry);

  els.aiSettingsBtn.addEventListener("click", openAiModal);
  els.openAiFromReaderBtn.addEventListener("click", openAiModal);
  els.snarkToggleBtn.addEventListener("click", () => {
    state.snarkEnabled = !state.snarkEnabled;
    saveSnarkMode(state.snarkEnabled);
    updateSnarkUI();
    renderCalendar();
  });
  els.closeAiModalBtn.addEventListener("click", closeAiModal);
  els.cancelAiModalBtn.addEventListener("click", closeAiModal);
  els.saveAiSettingsBtn.addEventListener("click", handleSaveAiSettings);
  els.clearAiKeyBtn.addEventListener("click", handleClearAiKey);

  els.aiProviderSelect.addEventListener("change", () => {
    const provider = els.aiProviderSelect.value;
    const info = AI_PROVIDERS[provider];
    syncModalFieldVisibility(provider);
    if (info) {
      els.aiModelInput.value = info.defaultModel || "";
    }
  });

  els.toggleKeyVisibilityBtn.addEventListener("click", () => {
    const isPassword = els.aiApiKeyInput.type === "password";
    els.aiApiKeyInput.type = isPassword ? "text" : "password";
    els.toggleKeyVisibilityBtn.textContent = isPassword ? "숨기기" : "보기";
  });

  els.aiSettingsModal.addEventListener("click", (event) => {
    if (event.target === els.aiSettingsModal) {
      closeAiModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.aiSettingsModal.hidden) {
      closeAiModal();
    }
  });

  /* -------------------- Init -------------------- */
  updateSnarkUI();
  updateAiStatusIndicator();
  renderCalendar();
  detectServerAi();
})();
