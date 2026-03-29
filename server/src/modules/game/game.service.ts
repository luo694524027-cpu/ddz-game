import { Injectable } from '@nestjs/common';

// 扑克牌定义
export type Card = {
  suit: string;      // 花色: spade, heart, club, diamond
  rank: string;      // 点数: 3-10, J, Q, K, A, 2
  value: number;     // 数值: 3-15 (2最大为15)
  display: string;   // 显示文本
};

// 牌型
export type CardType = 
  | 'single'        // 单张
  | 'pair'          // 对子
  | 'triple'        // 三张
  | 'triple_single' // 三带一
  | 'triple_pair'   // 三带二
  | 'straight'      // 顺子
  | 'straight_pair' // 连对
  | 'plane'         // 飞机
  | 'bomb'          // 炸弹
  | 'rocket'        // 王炸
  | 'four_two';     // 四带二

// 游戏状态
export type GameState = {
  roomId: number;
  status: 'waiting' | 'calling' | 'playing' | 'finished';
  deck: Card[];                    // 牌堆
  bottomCards: Card[];             // 底牌
  players: PlayerState[];          // 玩家状态
  landlordId: number | null;       // 地主ID
  currentPlayerIndex: number;      // 当前出牌玩家索引
  lastPlay: { cards: Card[], playerId: number, type: CardType } | null;
  winner: number | null;
  passCount: number;               // 连续过牌次数
  turnStartTime: number;           // 回合开始时间戳（毫秒）
  turnTimeout: number;             // 回合超时时间（秒）
};

export type PlayerState = {
  id: number;
  nickname: string;
  isAI: boolean;
  cards: Card[];
  isLandlord: boolean;
  isReady: boolean;
};

// 牌型判断结果
type CardAnalysis = {
  type: CardType;
  cards: Card[];
  mainValue: number;  // 主牌点数
  length: number;     // 顺子长度等
};

@Injectable()
export class GameService {
  private readonly SUITS = ['spade', 'heart', 'club', 'diamond'];
  private readonly RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
  private readonly JOKERS = [
    { suit: 'joker', rank: 'small', value: 16, display: '小王' },
    { suit: 'joker', rank: 'big', value: 17, display: '大王' }
  ];

  // 创建一副牌
  createDeck(): Card[] {
    const deck: Card[] = [];
    
    // 添加普通牌
    for (const suit of this.SUITS) {
      for (let i = 0; i < this.RANKS.length; i++) {
        deck.push({
          suit,
          rank: this.RANKS[i],
          value: i + 3, // 3-15
          display: this.getDisplayText(suit, this.RANKS[i])
        });
      }
    }
    
    // 添加大小王
    deck.push(...this.JOKERS as Card[]);
    
    return deck;
  }

  // 获取显示文本
  private getDisplayText(suit: string, rank: string): string {
    const suitSymbol: Record<string, string> = {
      spade: '♠',
      heart: '♥',
      club: '♣',
      diamond: '♦'
    };
    return `${suitSymbol[suit] || ''}${rank}`;
  }

  // 洗牌
  shuffleDeck(deck: Card[]): Card[] {
    const shuffled = [...deck];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  // 发牌
  dealCards(deck: Card[]): { playerCards: Card[][], bottomCards: Card[] } {
    const shuffled = this.shuffleDeck(deck);
    return {
      playerCards: [
        sortedCards(shuffled.slice(0, 17)),
        sortedCards(shuffled.slice(17, 34)),
        sortedCards(shuffled.slice(34, 51))
      ],
      bottomCards: sortedCards(shuffled.slice(51, 54))
    };
  }

  // 排序手牌
  sortCards(cards: Card[]): Card[] {
    return sortedCards(cards);
  }

  // 判断牌型
  analyzeCards(cards: Card[]): CardAnalysis | null {
    if (cards.length === 0) return null;
    
    const sorted = this.sortCards(cards);
    const values = sorted.map(c => c.value);
    const counts = this.getCounts(values);
    
    // 王炸
    if (cards.length === 2 && values.includes(16) && values.includes(17)) {
      return { type: 'rocket', cards: sorted, mainValue: 17, length: 2 };
    }
    
    // 炸弹
    if (cards.length === 4 && counts.size === 1) {
      return { type: 'bomb', cards: sorted, mainValue: values[0], length: 4 };
    }
    
    // 单张
    if (cards.length === 1) {
      return { type: 'single', cards: sorted, mainValue: values[0], length: 1 };
    }
    
    // 对子
    if (cards.length === 2 && counts.size === 1) {
      return { type: 'pair', cards: sorted, mainValue: values[0], length: 2 };
    }
    
    // 三张
    if (cards.length === 3 && counts.size === 1) {
      return { type: 'triple', cards: sorted, mainValue: values[0], length: 3 };
    }
    
    // 三带一
    if (cards.length === 4) {
      const countValues = Array.from(counts.values());
      if (countValues.includes(3) && countValues.includes(1)) {
        const mainValue = Array.from(counts.entries()).find(([_, c]) => c === 3)?.[0] || 0;
        return { type: 'triple_single', cards: sorted, mainValue, length: 4 };
      }
    }
    
    // 三带二
    if (cards.length === 5) {
      const countValues = Array.from(counts.values());
      if (countValues.includes(3) && countValues.includes(2)) {
        const mainValue = Array.from(counts.entries()).find(([_, c]) => c === 3)?.[0] || 0;
        return { type: 'triple_pair', cards: sorted, mainValue, length: 5 };
      }
    }
    
    // 顺子 (5张及以上连续单张，不含2和王)
    if (cards.length >= 5 && !values.includes(15) && !values.includes(16) && !values.includes(17)) {
      if (this.isConsecutive(values) && counts.size === cards.length) {
        return { type: 'straight', cards: sorted, mainValue: Math.max(...values), length: cards.length };
      }
    }
    
    // 连对 (3对及以上连续对子)
    if (cards.length >= 6 && cards.length % 2 === 0) {
      if (!values.includes(15) && !values.includes(16) && !values.includes(17)) {
        const pairs = Array.from(counts.entries()).filter(([_, c]) => c === 2);
        if (pairs.length === cards.length / 2) {
          const pairValues = pairs.map(([v]) => v).sort((a, b) => a - b);
          if (this.isConsecutive(pairValues)) {
            return { type: 'straight_pair', cards: sorted, mainValue: Math.max(...pairValues), length: cards.length };
          }
        }
      }
    }
    
    // 飞机 (2组及以上连续三张)
    if (cards.length >= 6) {
      const triples = Array.from(counts.entries()).filter(([_, c]) => c >= 3);
      if (triples.length >= 2) {
        const tripleValues = triples.map(([v]) => v).sort((a, b) => a - b);
        if (!tripleValues.includes(15) && this.isConsecutive(tripleValues)) {
          const wingCount = cards.length - triples.length * 3;
          if (wingCount === 0 || wingCount === triples.length || wingCount === triples.length * 2) {
            return { type: 'plane', cards: sorted, mainValue: Math.max(...tripleValues), length: cards.length };
          }
        }
      }
    }
    
    // 四带二
    if (cards.length === 6) {
      const fourCard = Array.from(counts.entries()).find(([_, c]) => c === 4);
      if (fourCard) {
        return { type: 'four_two', cards: sorted, mainValue: fourCard[0], length: 6 };
      }
    }
    
    return null;
  }

  // 统计每个点数的数量
  private getCounts(values: number[]): Map<number, number> {
    const counts = new Map<number, number>();
    for (const v of values) {
      counts.set(v, (counts.get(v) || 0) + 1);
    }
    return counts;
  }

  // 判断是否连续
  private isConsecutive(values: number[]): boolean {
    const sorted = [...new Set(values)].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] - sorted[i - 1] !== 1) return false;
    }
    return true;
  }

  // 判断出牌是否有效
  canPlay(cards: Card[], lastPlay: { cards: Card[], type: CardType } | null): boolean {
    const analysis = this.analyzeCards(cards);
    if (!analysis) return false;
    
    // 没有上家出牌，任意牌型都可以
    if (!lastPlay) return true;
    
    // 王炸最大
    if (analysis.type === 'rocket') return true;
    
    // 炸弹可以炸
    if (analysis.type === 'bomb') {
      if (lastPlay.type === 'rocket') return false;
      if (lastPlay.type === 'bomb') {
        return analysis.mainValue > this.getMainValue(lastPlay);
      }
      return true;
    }
    
    // 同类型比较
    if (analysis.type === lastPlay.type && analysis.length === lastPlay.cards.length) {
      return analysis.mainValue > this.getMainValue(lastPlay);
    }
    
    return false;
  }

  private getMainValue(play: { cards: Card[], type: CardType }): number {
    const values = play.cards.map(c => c.value);
    const counts = this.getCounts(values);
    
    // 对于三带一/三带二/飞机等，返回主要牌的点数
    if (['triple_single', 'triple_pair', 'plane', 'four_two'].includes(play.type)) {
      return Array.from(counts.entries())
        .filter(([_, c]) => c >= 3)
        .map(([v]) => v)
        .sort((a, b) => b - a)[0] || 0;
    }
    
    return Math.max(...values);
  }

  // AI出牌逻辑
  aiPlay(cards: Card[], lastPlay: { cards: Card[], type: CardType } | null): Card[] | null {
    const sorted = this.sortCards(cards);
    
    // 如果没有上家出牌，出最小的牌
    if (!lastPlay) {
      // 优先出单张
      return [sorted[0]];
    }
    
    // 尝试找出能打过上家的牌
    const possiblePlays = this.findPossiblePlays(sorted, lastPlay);
    
    if (possiblePlays.length === 0) {
      // 尝试用炸弹
      const bombs = this.findBombs(sorted);
      if (bombs.length > 0 && lastPlay.type !== 'rocket') {
        return bombs[0];
      }
      return null; // 过
    }
    
    // 选择最小的能打过的牌型
    return possiblePlays[0];
  }

  // 找出所有能打过上家的牌型
  private findPossiblePlays(cards: Card[], lastPlay: { cards: Card[], type: CardType }): Card[][] {
    const results: Card[][] = [];
    const values = cards.map(c => c.value);
    const counts = this.getCounts(values);
    
    switch (lastPlay.type) {
      case 'single':
        // 找比上家大的单张
        for (const card of cards) {
          if (card.value > lastPlay.cards[0].value) {
            results.push([card]);
          }
        }
        break;
        
      case 'pair':
        // 找比上家大的对子
        for (const [value, count] of counts) {
          if (count >= 2 && value > lastPlay.cards[0].value) {
            const pair = cards.filter(c => c.value === value).slice(0, 2);
            results.push(pair);
          }
        }
        break;
        
      case 'triple':
        // 找比上家大的三张
        for (const [value, count] of counts) {
          if (count >= 3 && value > this.getMainValue(lastPlay)) {
            const triple = cards.filter(c => c.value === value).slice(0, 3);
            results.push(triple);
          }
        }
        break;
        
      case 'triple_single':
        // 找三带一
        for (const [value, count] of counts) {
          if (count >= 3 && value > this.getMainValue(lastPlay)) {
            const triple = cards.filter(c => c.value === value).slice(0, 3);
            const single = cards.find(c => c.value !== value);
            if (single) {
              results.push([...triple, single]);
            }
          }
        }
        break;
        
      case 'straight':
        // 找更大的顺子
        const straightLen = lastPlay.cards.length;
        const minMainValue = this.getMainValue(lastPlay);
        for (let start = 3; start <= 14 - straightLen + 1; start++) {
          if (start + straightLen - 1 > minMainValue) {
            const straight: Card[] = [];
            let valid = true;
            for (let v = start; v < start + straightLen; v++) {
              const card = cards.find(c => c.value === v);
              if (card) {
                straight.push(card);
              } else {
                valid = false;
                break;
              }
            }
            if (valid) {
              results.push(straight);
            }
          }
        }
        break;
        
      case 'bomb':
        // 找更大的炸弹
        for (const [value, count] of counts) {
          if (count >= 4 && value > this.getMainValue(lastPlay)) {
            const bomb = cards.filter(c => c.value === value).slice(0, 4);
            results.push(bomb);
          }
        }
        break;
    }
    
    // 按主值排序，选择最小的
    return results.sort((a, b) => {
      const aAnalysis = this.analyzeCards(a);
      const bAnalysis = this.analyzeCards(b);
      return (aAnalysis?.mainValue || 0) - (bAnalysis?.mainValue || 0);
    });
  }

  // 找炸弹
  private findBombs(cards: Card[]): Card[][] {
    const bombs: Card[][] = [];
    const values = cards.map(c => c.value);
    const counts = this.getCounts(values);
    
    // 四张炸弹
    for (const [value, count] of counts) {
      if (count >= 4) {
        bombs.push(cards.filter(c => c.value === value).slice(0, 4));
      }
    }
    
    // 王炸
    const hasSmallJoker = cards.some(c => c.value === 16);
    const hasBigJoker = cards.some(c => c.value === 17);
    if (hasSmallJoker && hasBigJoker) {
      bombs.push(cards.filter(c => c.value >= 16));
    }
    
    return bombs;
  }

  // 判断是否叫地主
  aiShouldCall(cards: Card[]): boolean {
    // 简单策略：有大牌就叫
    const values = cards.map(c => c.value);
    const hasBigJoker = values.includes(17);
    const hasSmallJoker = values.includes(16);
    const bombs = this.findBombs(cards);
    
    // 有王炸或炸弹就叫
    if (hasBigJoker && hasSmallJoker) return true;
    if (bombs.length > 0) return true;
    
    // 有大小王就叫
    if (hasBigJoker || hasSmallJoker) return true;
    
    // 有2的对子或三张就叫
    const twos = values.filter(v => v === 15).length;
    if (twos >= 2) return true;
    
    return false;
  }
}

// 排序函数
function sortedCards(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => b.value - a.value);
}
