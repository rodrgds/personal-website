import {
  escolha,
  pausa,
  s,
  q,
  row,
  eq,
  table,
  fig,
  txt,
  line,
  box,
  dot,
  arrow,
  at,
} from "./kit";

// Valores no início de cada ronda. As cores só mudam ao mudar a regra.
function curva(
  alt: string,
  pontos: [number, number, string][],
  marcas: number[],
) {
  const teto = Math.max(...marcas);
  const x = (i: number) => 160 + (1400 * i) / (pontos.length - 1);
  const y = (n: number) => 313 - (262 * n) / teto;
  return fig(
    436,
    alt,
    ...marcas.map(
      (n) =>
        txt(92, y(n), String(n), "muted", 38, "end") +
        line(120, y(n), 1610, y(n), "muted", 2, true),
    ),
    line(120, 313, 1610, 313),
    line(120, 313, 120, 32),
    ...pontos.map(
      ([n, passo, cor], i) =>
        txt(x(i), 355, String(i + 1), "ink", 38) +
        at(
          passo,
          i ? line(x(i - 1), y(pontos[i - 1][0]), x(i), y(n), cor, 6) : "",
          dot(x(i), y(n), 11, cor),
        ),
    ),
    txt(840, 409, "Ronda", "muted", 39),
  );
}

export default [
  s(
    "E se a aplicação demorar a ler?",
    [
      row(
        "O recetor guarda temporariamente os dados num espaço de memória, o <i>buffer</i>.",
      ),
      fig(
        292,
        "Oito espaços de mil bytes. Cinco estão ocupados. A aplicação lê dois e liberta-os.",
        ...["Antes", "Depois"].map((t, j) =>
          at(
            j,
            txt(25, 70 + j * 147, t, "ink", 42, "start"),
            ...Array.from({ length: 8 }, (_, i) => {
              const ocupado = i < 5 - 2 * j;
              return (
                box(
                  258 + i * 175,
                  16 + j * 147,
                  160,
                  110,
                  ocupado ? "orange" : "green",
                ) +
                txt(
                  338 + i * 175,
                  71 + j * 147,
                  ocupado ? "1000" : "livre",
                  ocupado ? "orange" : "green",
                  38,
                )
              );
            }),
          ),
        ),
      ),
      row("<b>rwnd</b> indica o espaço livre em bytes."),
      eq("rwnd passa de 3000 para 5000 bytes", 1),
    ],
    [
      "O TCP pode confirmar dados antes de o programa os ler. Onde ficam entretanto? Neste exemplo, o recetor reservou oito mil bytes de memória. Já recebeu cinco mil por ordem e a aplicação ainda não leu nenhum. Restam três mil. O recetor anuncia ao emissor quanto mais aceita no campo Window do cabeçalho TCP. Chamamos a esse limite janela de receção, ou rwnd, de receive window. É assim que o controlo de fluxo protege o recetor.",
      "Agora o programa lê dois mil bytes e liberta esse espaço. Sem novas chegadas, sobram cinco mil bytes livres. O recetor pode anunciar a nova janela sem mudar o número de confirmação. Se a memória encher, pode anunciar zero. O emissor suspende o envio de dados novos até voltar a haver espaço. A ligação continua aberta.",
    ],
  ),
  s(
    "O outro limite vem da rede",
    [
      fig(
        265,
        "Um emissor vê uma fila num encaminhador e um recetor com espaço livre.",
        box(15, 76, 290, 116),
        txt(160, 134, "Emissor"),
        arrow(310, 134, 510, 134),
        ...[0, 1, 2, 3].map((i) => box(522 + i * 102, 95, 85, 78, "orange")),
        txt(715, 44, "Fila na rede", "orange"),
        arrow(945, 134, 1255, 134),
        box(1260, 76, 394, 116, "green"),
        txt(1457, 134, "Recetor"),
        at(
          1,
          txt(715, 224, "cwnd = 4000", "orange"),
          txt(1457, 224, "rwnd = 9000", "green"),
        ),
      ),
      row(
        "A janela de congestionamento <b>cwnd</b> limita o que o emissor mantém por confirmar.",
      ),
      eq("Limite = mínimo de cwnd e rwnd", 1),
      eq("mín(4000, 9000) = 4000 bytes", 1),
    ],
    [
      "Mesmo que sobre espaço no destino, uma fila pode encher a meio do caminho. Se insistirmos em enviar mais depressa do que os pacotes saem da fila, aumentam os atrasos e podem perder-se pacotes. Para regular a carga na rede, o emissor mantém a janela de congestionamento. A abreviatura cwnd vem de congestion window. É uma variável local que o emissor ajusta à medida que recebe confirmações ou deteta perdas.",
      "O recetor anuncia nove mil bytes, mas o emissor limita-se a quatro mil. Vale o menor dos dois. No cabeçalho só vês a janela de receção. Para anunciar janelas maiores, os extremos podem combinar um fator de escala na abertura. E em UDP? O protocolo não faz controlo de fluxo nem de congestionamento. Cabe à aplicação regular o ritmo.",
    ],
  ),
  q(
    "Ainda cabem 6000 bytes?",
    [
      row(
        "A recebeu ACK 4001. Já enviou até ao byte 8500. Tem cwnd de 8000 e rwnd de 6000 bytes.",
      ),
      fig(
        195,
        "A janela reparte-se entre bytes em voo e espaço para dados novos.",
        at(
          1,
          box(70, 65, 1155, 111, "blue"),
          txt(647, 121, "4500 em voo", "blue"),
          txt(70, 29, "4001", "ink", 39, "start"),
          txt(1225, 29, "8501", "ink", 39),
        ),
        at(
          2,
          box(1225, 65, 385, 111, "green"),
          txt(1418, 121, "1500 livres", "green"),
          txt(1610, 29, "10 000", "ink", 39, "end"),
        ),
      ),
      eq("Em voo = 8500 − 4000 = 4500 bytes", 1),
      eq("Margem = 6000 − 4500 = 1500 bytes", 2),
    ],
    [
      "Dizemos que os bytes enviados e ainda por confirmar estão em voo. Podem até já ter chegado ao destino, desde que a confirmação ainda não tenha regressado. Supõe que não houve perdas nem retransmissões. A aplicação tem mais seis mil bytes prontos. Quantos pode A enviar já? Antes de fazeres contas, escreve o último byte confirmado.",
      "ACK quatro mil e um confirma até quatro mil inclusive. Do quatro mil e um ao oito mil e quinhentos vão quatro mil e quinhentos bytes em voo. Subtrair diretamente o valor do ACK ao último enviado faria desaparecer um byte.",
      "A menor janela vale seis mil. Já usaste quatro mil e quinhentos. Restam mil e quinhentos, do oito mil quinhentos e um ao dez mil. Se a conta desse um valor negativo, a margem para dados novos seria zero.",
    ],
  ),
  s(
    "Quanto tempo esperar pelo ACK?",
    [
      row(
        "O tempo de ida e volta, <b>RTT</b>, varia com as filas. Uma medição dá uma amostra.",
      ),
      fig(
        255,
        "Para a mesma média de 80 milissegundos, a segunda ligação tem maior variação.",
        ...[
          [78, 80, 82],
          [40, 80, 120],
        ].map(
          (a, i) =>
            txt(28, 55 + 100 * i, i ? "B" : "A", "ink", 44, "start") +
            line(180, 55 + 100 * i, 1570, 55 + 100 * i, "muted", 3) +
            a
              .map((n) =>
                dot(
                  180 + (n - 30) * 13,
                  55 + 100 * i,
                  11,
                  i ? "orange" : "blue",
                ),
              )
              .join(""),
        ),
        ...[40, 80, 120].map((n) =>
          txt(180 + (n - 30) * 13, 219, n + " ms", "muted", 38),
        ),
      ),
      row("A média é 80 ms nas duas ligações."),
      eq("RTO = média estimada + 4 × desvio", 1),
    ],
    [
      "Mede desde o envio de dados até à chegada da confirmação correspondente. Obténs uma amostra do tempo de ida e volta, o round trip time. Em A medimos setenta e oito, oitenta e oitenta e dois milissegundos. Em B, quarenta, oitenta e cento e vinte. Se escolhesses um prazo fixo de noventa milissegundos, qual das duas ligações provocaria uma retransmissão desnecessária?",
      "Em B, a última confirmação chegaria tarde para esse prazo. Por isso, além de uma média que se vai atualizando, estimamos o desvio, uma medida de quanto as amostras se afastam do valor esperado. O emissor ajusta o prazo de retransmissão, o RTO, de retransmission timeout. Soma à média estimada quatro vezes o desvio. Mais variação dá mais margem.",
    ],
  ),
  q(
    "Que prazo dá a nova amostra?",
    [
      row("Média 80 ms · Desvio 10 ms · Amostra 120 ms"),
      row(
        "Erro = amostra − média antiga. Soma ⅛ do erro à média.<br>Desvio novo = ¾ do anterior + ¼ do erro absoluto.",
      ),
      eq("Erro = 120 − 80 = 40 ms", 1),
      eq("Média = 80 + 40 ÷ 8 = 85 ms", 1),
      eq("Desvio = ¾ × 10 + ¼ × 40 = 17,5 ms", 2),
      eq("RTO = 85 + 4 × 17,5 = 155 ms", 2),
    ],
    [
      "Vamos atualizar as duas estimativas. A média absorve um oitavo da diferença entre a amostra e a média anterior. O desvio conserva três quartos do valor antigo e recebe um quarto do valor absoluto dessa diferença. Se a diferença fosse negativa, só lhe tiravas o sinal na conta do desvio. Calcula o novo prazo com a fórmula da aula, sem aplicar limites mínimos ou arredondamentos.",
      "A amostra demorou mais quarenta milissegundos do que esperávamos. Um oitavo de quarenta dá cinco. A média sobe para oitenta e cinco. Assim, uma única observação não substitui toda a história.",
      "Para o desvio, conservamos sete vírgula cinco e acrescentamos dez. Quatro vezes dezassete vírgula cinco dá setenta. Somamos os oitenta e cinco da média e obtemos cento e cinquenta e cinco milissegundos.",
    ],
  ),
  s(
    "Qual das cópias chegou?",
    [
      fig(
        365,
        "O emissor envia aos 0 e 200 ms e recebe o ACK aos 240 ms. Não sabe qual dos envios o provocou.",
        arrow(44, 104, 1640, 104, "muted", 4),
        txt(160, 43, "Original", "blue"),
        txt(1260, 43, "Cópia", "orange"),
        txt(1480, 43, "ACK", "green"),
        dot(160, 104, 12, "blue"),
        dot(1260, 104, 12, "orange"),
        dot(1480, 104, 12, "green"),
        txt(160, 161, "0 ms", "blue", 42),
        txt(1260, 161, "200 ms", "orange", 42),
        txt(1480, 161, "240 ms", "green", 42),
        at(
          1,
          arrow(160, 234, 1480, 234, "blue"),
          txt(820, 285, "240 ms", "blue", 42),
          arrow(1260, 288, 1480, 288, "orange"),
          txt(1370, 336, "40 ms", "orange", 42),
        ),
      ),
      row("Medimos 240 ms ou apenas 40 ms?"),
      row("Regra de Karn · excluir esta amostra.", 1),
      eq("Prazo após expirar · 200 → 400 → 800 ms", 2),
    ],
    [
      "Vês apenas o que acontece no emissor. O tempo corre para a direita. Envias dados no instante zero. Ao fim de duzentos milissegundos ainda não chegou a confirmação e envias uma cópia com a mesma numeração. Aos duzentos e quarenta chega um ACK. Pelo número de confirmação, consegues distinguir se foi provocado pela primeira transmissão ou pela segunda?",
      "Sem informação adicional, não consegues. Se contares desde o original, obténs duzentos e quarenta. Desde a cópia, quarenta. A regra de Karn evita contaminar a estimativa do RTT com esta ambiguidade. Esperamos por uma medição sem retransmissão.",
      "Entretanto, a cada expiração consecutiva duplicamos o intervalo de espera. A primeira repetição aos duzentos teria agora quatrocentos milissegundos de prazo. Se o ACK não chegasse, repetiríamos aos seiscentos e esperaríamos mais oitocentos. É o recuo exponencial.",
    ],
  ),
  escolha(
    "Quanto pode sair já?",
    "TCP · o último byte enviado foi o 9 000. Chega ACK 7001 com rwnd = 3 500 B. Depois de o processar, cwnd = 5 000 B. Há dados para enviar e não houve perdas. Quantos bytes novos podem sair já?",
    ["1 499 B", "3 000 B", "3 500 B", "1 500 B"],
    "D",
    "Por confirmar · do byte 7 001 ao 9 000, inclusive.",
    [
      "Uma aplicação tem sempre dados prontos. Acabou de chegar uma confirmação que também anuncia a janela do recetor. Usa os valores depois dessa chegada. Para além da opção, escreve o número do último byte que poderias enviar agora.",
      "O primeiro byte que ainda falta confirmar é sete mil e um. Até nove mil, contando ambas as pontas, são dois mil bytes. Se subtraíres diretamente as duas pontas do intervalo, perdes um byte na contagem.",
      "A janela mais pequena é a do recetor. Tira os dois mil que continuam em voo aos três mil e quinhentos. Cabem mil e quinhentos novos, até ao dez mil e quinhentos. Três mil seria a margem se olhasses só para a janela de congestionamento.",
    ],
  ),
  s(
    "Arrancar com um segmento",
    [
      row("TCP Reno · cwnd em MSS · Um RTT por ronda"),
      curva(
        "No arranque lento, a janela começa em um e passa a dois, quatro e oito segmentos.",
        [
          [1, 0, "blue"],
          [2, 1, "blue"],
          [4, 1, "blue"],
          [8, 1, "blue"],
        ],
        [0, 2, 4, 6, 8],
      ),
      eq("Um ACK novo acrescenta 1 MSS.", 1),
    ],
    [
      "Há várias formas de ajustar a janela de congestionamento. Vamos usar o modelo clássico de TCP Reno dos exercícios. Cada ponto marca a janela disponível no início de uma ronda. Medimos a janela em múltiplos do MSS, o tamanho máximo dos dados de um segmento. Começamos com um segmento cheio, há sempre dados para enviar e o recetor tem espaço de sobra. Uma implementação atual pode começar com mais.",
      "Na fase de arranque lento, ou slow start, cada confirmação nova de um segmento completo acrescenta um MSS. Um segmento gera uma confirmação e passamos a dois. Dois geram duas e passamos a quatro. Ao fim de três idas e voltas chegamos a oito. O nome lento vem do início prudente. A janela cresce exponencialmente enquanto estas condições se mantêm.",
    ],
  ),
  s(
    "Quando se deixa de duplicar",
    [
      row("Limiar de arranque lento · <b>ssthresh</b> = 8 MSS"),
      curva(
        "Janela em MSS nas sete rondas. Ao atingir oito passa a crescer uma unidade por ronda.",
        [
          [1, 0, "blue"],
          [2, 0, "blue"],
          [4, 0, "blue"],
          [8, 0, "blue"],
          [9, 1, "green"],
          [10, 1, "green"],
          [11, 1, "green"],
        ],
        [0, 4, 8, 11],
      ),
      eq("A partir de 8, soma 1 MSS por RTT.", 1),
    ],
    [
      "Se continuássemos a duplicar a janela, bastaria uma ronda para passar de uma rede com alguma folga a uma fila cheia. O emissor guarda por isso um limiar. Vais vê-lo escrito como ssthresh, abreviatura de slow start threshold. Enquanto a janela está abaixo do limiar, usamos o arranque lento. Segue os quatro primeiros pontos. Na quarta ronda a janela atinge oito.",
      "Nos nossos exercícios, na igualdade já usamos a fase de prevenção de congestionamento, ou congestion avoidance. A janela passa de oito para nove, depois dez e onze. O crescimento agora é linear, cerca de um segmento por ida e volta. A mudança de inclinação aqui resulta de atingir o limiar. Não precisámos de perder nenhum pacote.",
    ],
  ),
  q(
    "Quanto vale cada confirmação?",
    [
      row(
        "Fase linear · cwnd = 8 000 B · segmentos cheios de 1 000 B (1 MSS).",
      ),
      row("Por ACK novo, acrescenta uma fração do MSS igual a MSS ÷ cwnd."),
      eq("Incremento ≈ MSS × MSS ÷ cwnd", 0),
      eq("1000 × 1000 ÷ 8000 = 125 bytes", 1),
      eq("8 ACK × 125 ≈ 1000 bytes por RTT", 2),
    ],
    [
      "O gráfico avança uma vez por ronda, mas as confirmações vão chegando ao longo do tempo. Como se reparte o crescimento por elas? Admite que cada segmento gera um ACK novo. Calcula o incremento no primeiro ACK e estima o ganho numa ronda, usando para a estimativa o valor da janela no início. Começa por descobrir quantos segmentos completos cabem na janela.",
      "Cabem oito segmentos de mil bytes. Cada um representa um oitavo da janela. Por isso, na primeira confirmação, acrescentas um oitavo de mil bytes. Dá cento e vinte e cinco bytes.",
      "Oito aumentos desse tamanho dariam mil bytes. É uma aproximação, porque o denominador vai crescendo se recalculares a cada ACK. Acrescentar mil bytes a cada confirmação faria a janela duplicar, que era a regra da fase anterior.",
    ],
  ),
  q(
    "Quanto saiu em cinco rondas?",
    [
      row(
        "Reno · cwnd inicial de 1 MSS · limiar de 8 MSS · MSS de 1200 B. Janela sempre cheia, um ACK por segmento e sem perdas.",
      ),
      table(
        [
          ["Ronda", "1", "2", "3", "4", "5", "6"],
          ["cwnd em MSS", "1", "2", "4", "8", "9", "10"],
          ["Total em segmentos", "1", "3", "7", "15", "24", "34"],
        ],
        [0, 1, 2],
      ),
      eq("1 + 2 + 4 + 8 + 9 = 24 segmentos", 2),
      eq("24 × 1200 = 28 800 bytes", 2),
    ],
    [
      "A aplicação enche a janela em cada ronda e o recetor confirma cada segmento. Queremos saber quantos bytes de dados saíram até ao fim da quinta ronda e qual é a janela no início da sexta. Faz duas linhas no papel, uma para a janela de cada ronda e outra para o total enviado. São grandezas diferentes.",
      "Começas com um segmento, depois dois, quatro e oito. Ao atingir oito, muda a regra. Na quinta ronda envias nove. No início da sexta a janela já vale dez.",
      "Nas cinco primeiras rondas saíram vinte e quatro segmentos de mil e duzentos bytes, ou seja, vinte e oito mil e oitocentos bytes. E quando saiu o sétimo segmento? Na terceira ronda. Se cada envio for instantâneo e começares no instante zero, já o enviaste ao fim de dois RTT. Só ao fim de três é que está confirmado.",
    ],
  ),
  s(
    "Quando o prazo expira",
    [
      row("Expira o temporizador com 16 MSS em voo."),
      fig(
        226,
        "A perda reduz o limiar para oito e a janela para um. O emissor volta ao arranque lento.",
        box(16, 54, 390, 118),
        txt(211, 113, "16 em voo"),
        at(
          1,
          arrow(410, 110, 845, 110, "orange"),
          txt(624, 57, "metade", "orange", 42),
          box(850, 49, 360, 127, "orange"),
          txt(1030, 113, "limiar 8", "orange"),
        ),
        at(2, box(1270, 49, 390, 127, "red"), txt(1465, 113, "cwnd 1", "red")),
      ),
      eq("ssthresh = máx(16 ÷ 2, 2) = 8 MSS", 1),
      eq("cwnd = 1 MSS", 2),
      row("Retransmite e retoma o arranque lento.", 2),
    ],
    [
      "A janela cresceu, há dezasseis segmentos completos por confirmar e o prazo expira. O TCP interpreta este silêncio como sinal de possível congestionamento grave. Pode haver outra causa para a perda, mas o emissor decide abrandar. Há dois números a atualizar. Se os misturares, vais errar a ronda seguinte.",
      "Primeiro calcula o novo limiar. Usa metade dos dados em voo, com um mínimo de dois MSS. Neste caso dá oito. Nos exercícios com janela cheia, o volume em voo coincide com a janela de congestionamento. Se a aplicação só usou parte da janela, tens de olhar para o que realmente enviou.",
      "Depois reduz a janela de congestionamento a um MSS e repete o segmento em falta. Quando voltarem as confirmações, o arranque lento leva a janela até ao novo limiar.",
    ],
  ),
  q(
    "De mil para quinhentos?",
    [
      row(
        "A janela está cheia com 1000 segmentos de um MSS. Ocorre um <i>timeout</i>.",
      ),
      row(
        "Quais são os dois novos valores? E após três rondas completas sem novas perdas?",
      ),
      eq("ssthresh = 1000 ÷ 2 = 500 MSS", 1),
      eq("cwnd = 1 MSS", 1),
      eq("1 → 2 → 4 → 8 MSS", 2),
    ],
    [
      "Esta é uma armadilha frequente. A palavra metade pode aparecer em várias opções, ora associada à janela, ora ao limiar, ora aos dois. Antes de escolheres, identifica o sinal que revelou a perda. Neste caso o temporizador expirou. Supõe que há dados suficientes e uma confirmação por segmento durante a recuperação. Escreve o estado imediato e avança três rondas.",
      "Como os mil segmentos estão por confirmar, metade dá quinhentos. Esse é o novo limiar. A janela de congestionamento desce a um segmento. Mandar logo quinhentos ignoraria o efeito do timeout.",
      "No início da recuperação temos um. Depois de uma ronda, dois. Ao fim da segunda, quatro. Depois da terceira, oito. O limiar continua em quinhentos. Ainda estamos muito abaixo dele e, portanto, em arranque lento.",
    ],
  ),
  s(
    "Três repetições do mesmo ACK",
    [
      row(
        "Um segmento perdeu-se, mas os seguintes chegaram. Há 12 MSS em voo quando chega o terceiro duplicado.",
      ),
      fig(
        240,
        "ACK 501 inicial e três duplicados levam à retransmissão rápida do segmento 501.",
        ...[0, 1, 2, 3].map(
          (i) =>
            box(10 + i * 300, 20, 270, 99, i ? "orange" : "blue") +
            txt(145 + i * 300, 70, "ACK 501", i ? "orange" : "blue", 42) +
            txt(145 + i * 300, 174, i ? "dup. " + i : "inicial", "ink", 40),
        ),
        at(
          1,
          arrow(1195, 70, 1330, 70, "red"),
          box(1340, 20, 314, 99, "red"),
          txt(1497, 70, "SEQ 501", "red", 42),
          txt(1497, 174, "repetir", "red", 40),
        ),
      ),
      eq("Após recuperar, cwnd = ssthresh = 6 MSS", 1),
      row("A seguir, a janela cresce para 7 MSS.", 2),
    ],
    [
      "Agora o emissor continua a ouvir o recetor. Este repete o ACK quinhentos e um de cada vez que recebe um segmento para lá da lacuna. A terceira repetição sugere que o segmento em falta se perdeu, mas outros ainda passam. O Reno distingue este sinal de uma expiração do temporizador.",
      "O emissor repete logo o segmento que começa em quinhentos e um. O limiar desce para metade de doze, ou seja, seis. Durante a recuperação rápida, o Reno ajusta a janela provisoriamente. Nos gráficos da cadeira representamos o valor depois de confirmado o bloco recuperado. A janela fica então nos mesmos seis MSS.",
      "Seguimos na fase linear. Com uma ronda limpa passamos para sete. Este mecanismo chama-se aumento aditivo e redução multiplicativa. Em inglês, additive increase, multiplicative decrease. Daí a sigla AIMD.",
    ],
  ),
  q(
    "Que acontecimento explica a queda?",
    [
      row("Reno · MSS de 1 000 B · janela cheia · valores em bytes."),
      table([
        ["Estado", "cwnd", "ssthresh"],
        ["Antes", "8000", "20 000"],
        ["Após recuperar", "4000", "4000"],
      ]),
      row("Três ACK duplicados e recuperação rápida.", 1),
      eq("Com timeout, a janela cairia para 1000.", 2),
    ],
    [
      "Imagina que recebes apenas dois registos do emissor e sabes que houve uma perda isolada. Antes, a janela valia oito mil bytes e o limiar vinte mil. Logo a seguir à recuperação, ambos valem quatro mil. Qual dos mecanismos explica estes números no modelo da cadeira? E se a aplicação do destino tivesse acabado de ler quatro mil bytes, isso explicaria a mudança?",
      "Metade dos oito mil em voo dá o limiar de quatro mil. A janela também ficou em quatro mil após recuperar. É o padrão da retransmissão rápida provocada pelo terceiro ACK duplicado.",
      "Com um timeout, o limiar também ficaria em quatro mil, mas a janela imediata seria um MSS, aqui mil bytes. Uma leitura no destino poderia mudar a janela anunciada pelo recetor. Não explicaria o novo limiar do emissor.",
    ],
  ),
  q(
    "Consegues reconstruir a curva?",
    [
      row(
        "Reno · Início com 1 MSS e limiar de 8 MSS. Três ACK duplicados no fim da ronda 6 e timeout no fim da ronda 10.",
      ),
      curva(
        "Janelas nas treze rondas, com quedas após a sexta e a décima rondas.",
        [
          [1, 0, "blue"],
          [2, 0, "blue"],
          [4, 0, "blue"],
          [8, 0, "blue"],
          [9, 0, "green"],
          [10, 0, "green"],
          [5, 1, "red"],
          [6, 1, "green"],
          [7, 1, "green"],
          [8, 1, "green"],
          [1, 2, "red"],
          [2, 2, "blue"],
          [4, 2, "blue"],
        ],
        [0, 2, 4, 6, 8, 10],
      ),
      fig(
        84,
        "Cálculo do limiar após cada perda.",
        at(1, txt(415, 42, "Ronda 6 · 10 ÷ 2 = 5 MSS", "blue", 51)),
        at(2, txt(1245, 42, "Ronda 10 · 8 ÷ 2 = 4 MSS", "orange", 51)),
      ),
    ],
    [
      "Cada ponto indica a janela em MSS no início da ronda. Há sempre dados para encher a janela. A sexta ronda acaba com dez segmentos em voo e três ACK duplicados. Na décima expira o temporizador com a janela cheia. Completa primeiro as rondas sete a treze. Usa a regra simplificada de duplicar por ronda quando começas abaixo do limiar e ignora estados transitórios.",
      "A primeira perda reduz dez para cinco. Depois da recuperação rápida, o limiar e a janela valem cinco. Crescemos linearmente, por isso as três rondas seguintes começam com seis, sete e oito.",
      "Com o timeout, a janela volta a um MSS. O novo limiar é metade de oito, quatro MSS. A ronda onze começa com um segmento, a doze com dois e a treze com quatro. Na ronda seguinte já passaríamos para cinco.",
    ],
  ),
  pausa(
    "Quando volta aos 12 MSS?",
    [
      row(
        "Reno com 16 MSS em voo. Em A expira o temporizador. Em B há três ACK duplicados. Conta desde o fim da recuperação em cada caso. Quantos RTT sem perdas até cwnd atingir 12 MSS?",
      ),
      row("Modelo por rondas, janela sempre cheia, um ACK por segmento."),
      row("Nos dois casos, ssthresh = 8 MSS.", 1),
      row("A · 1 → 2 → 4 → 8 → 9 → 10 → 11 → 12", 2),
      row("B · 8 → 9 → 10 → 11 → 12", 3),
      eq("A precisa de 7 RTT e B de 4 RTT.", 3),
    ],
    [
      "Compara dois emissores no modelo Reno da cadeira. O cronómetro começa quando já reagiram à perda, depois da recuperação rápida no caso B. Exclui o tempo gasto a detetar a perda e a recuperá-la. Escreve as duas sequências e conta as passagens entre valores.",
      "A metade dos dezasseis segmentos que estavam em voo dá oito. Este limiar é comum. O valor que a janela assume imediatamente depois da reação à perda é que vai mudar.",
      "Depois de expirar o temporizador, volto a um segmento. Preciso de três tempos de ida e volta para chegar a oito. A partir daí, em cada ronda só ganho um. De oito até doze são mais quatro rondas.",
      "Na segunda experiência, saio da recuperação rápida já com oito. Preciso apenas das quatro rondas lineares. Se contaste oito e cinco, contaste os pontos desenhados. O tempo decorre entre dois pontos.",
    ],
  ),
  s(
    "Da janela ao débito",
    [
      row("<b>W</b> é o número médio de bytes em voo."),
      fig(
        248,
        "Em três intervalos consecutivos de 40 ms são confirmados 20 000 bytes por intervalo.",
        ...[0, 1, 2].map(
          (i) =>
            box(70 + 510 * i, 17, 505, 118, i === 1 ? "green" : "blue") +
            txt(323 + 510 * i, 76, "20 000 bytes", "ink", 44),
        ),
        ...[0, 1, 2, 3].map((i) =>
          txt(70 + 510 * i, 191, i * 40 + " ms", "muted", 38),
        ),
      ),
      eq("Débito ≈ W ÷ RTT", 1),
      eq("20 000 ÷ 0,040 = 500 000 bytes/s", 1),
      row("Em bits por segundo, são 4 Mbit/s.", 2),
    ],
    [
      "Imagina uma transferência longa e regular, sem perdas. Cada confirmação liberta espaço para enviar outros tantos bytes. Ao longo de uma ida e volta renovas, em média, os dados em voo. No desenho há vinte mil bytes por cada quarenta milissegundos. Queremos saber quantos passam num segundo. Quanto mais depressa voltarem os ACK, mais vezes podes reutilizar a mesma janela.",
      "Divide a quantidade de dados pelo tempo necessário para a renovar. Quarenta milissegundos são zero vírgula zero quatro segundos. Cabem vinte e cinco desses intervalos num segundo, o que dá quinhentos mil bytes por segundo.",
      "Multiplica por oito para obter quatro milhões de bits por segundo. Se o exercício te der a janela de congestionamento média, só a podes usar diretamente como W se a ligação a mantiver cheia.",
    ],
  ),
  q(
    "A janela chega para 20 Mbit/s?",
    [
      row(
        "Um percurso permite 20 Mbit/s de dados. RTT de 60 ms. Janela útil de 90 000 bytes. Sem perdas.",
      ),
      row(
        "Qual é o débito? Que janela permitiria aproveitar a capacidade toda?",
      ),
      eq("90 000 × 8 ÷ 0,060 = 12 Mbit/s", 1),
      eq("20 000 000 × 0,060 = 1 200 000 bit", 2),
      eq("1 200 000 ÷ 8 = 150 000 bytes", 2),
    ],
    [
      "Supõe que tens sempre dados para enviar. A capacidade já desconta os cabeçalhos. Compara o que o caminho permite com o que consegues manter em voo. Depois faz a conta ao contrário. Quantos bytes terias de enviar durante uma ida e volta para que nunca faltassem dados a caminho? Não precisas da distância física se já conheces o RTT.",
      "Noventa mil bytes dão setecentos e vinte mil bits. Divide por seis centésimos de segundo. Obténs doze milhões de bits por segundo. O menor dos limites é doze. A ligação deixa capacidade por usar.",
      "Para atingir vinte milhões, multiplica esse débito por sessenta milissegundos em segundos. O produto da capacidade pelo tempo de ida e volta dá um milhão e duzentos mil bits. Divide por oito. Faltam sessenta mil bytes à janela inicial para chegar aos cento e cinquenta mil.",
    ],
  ),
  q(
    "Que débito mostra esta captura?",
    [
      row("ACK 1001 aos 0 ms. Que débito útil se mede?"),
      table([
        ["Tempo", "Sentido", "Campo TCP", "Len"],
        ["5 ms", "A → B", "SEQ 1001", "1000"],
        ["7 ms", "A → B", "SEQ 2001", "1000"],
        ["210 ms", "A → B", "SEQ 1001", "1000"],
        ["250 ms", "B → A", "ACK 3001", "0"],
      ]),
      eq("3001 − 1001 = 2000 bytes", 1),
      eq("2000 × 8 ÷ 0,250 = 64 kbit/s", 2),
    ],
    [
      "Suponhamos que o ponto de captura vê as duas direções de uma única ligação. Aos zero milissegundos A recebe ACK mil e um. Segue-se este excerto, com algumas linhas omitidas, sem abertura nem fecho. Qual é o débito útil médio, em bits por segundo, medido pelo avanço das confirmações? Primeiro identifica a transmissão repetida. Depois decide se ela deve contar duas vezes para os dados úteis.",
      "O segmento que começa em mil e um aparece aos cinco e aos duzentos e dez milissegundos. Leva os mesmos mil bytes. A soma dos comprimentos dá três mil bytes transmitidos, mas a confirmação só avançou dois mil. Contamos cada byte novo uma vez.",
      "Dois mil bytes dão dezasseis mil bits. As confirmações estão separadas por um quarto de segundo. O débito útil médio medido assim é sessenta e quatro mil bits por segundo. O tempo da recuperação já está incluído.",
    ],
  ),
  s(
    "Medir o débito no laboratório",
    [
      row("Experiência 6 · Dois clientes FTP"),
      fig(
        290,
        "Num eixo temporal comum, a segunda transferência começa quando a primeira vai a meio.",
        txt(30, 58, "tuxY3", "blue", 46, "start"),
        box(300, 14, 1270, 91),
        txt(935, 60, "Primeiro ficheiro"),
        at(
          1,
          txt(30, 188, "tuxY2", "green", 46, "start"),
          box(935, 142, 635, 91, "green"),
          txt(1252, 188, "Segundo ficheiro"),
          line(935, 113, 935, 273, "muted", 4, true),
          txt(635, 257, "Sozinha", "muted", 40),
          txt(1260, 267, "Em simultâneo", "muted", 40),
        ),
      ),
      row("Wireshark → Estatísticas → Gráficos de E/S", 1),
      row("Compara as ligações em intervalos de 1 s.", 2),
    ],
    [
      "Na bancada da experiência seis, tuxY3 e tuxY2 são dois computadores clientes. Começa por capturar a transferência do primeiro. Identifica a ligação de dados do FTP pelo endereço e pelas portas. Confere a abertura e procura o sentido em que seguem os segmentos grandes. Os comandos do FTP passam noutra ligação.",
      "Enquanto o primeiro ficheiro ainda está a chegar, inicia a segunda transferência. Nos gráficos de entrada e saída do Wireshark, observa a primeira ligação antes e depois desse instante. Para veres as duas no mesmo gráfico tens de capturar num ponto que veja ambas.",
      "Usa intervalos do mesmo tamanho e compara o mesmo sentido. Os bits capturados podem incluir cabeçalhos e repetições. Para medir dados úteis, verifica também quanto avançam as confirmações. Procura perdas e alterações do RTT antes de atribuir uma queda à concorrência.",
    ],
  ),
  q(
    "Quem ficou com a capacidade?",
    [
      row(
        "Exemplo com duas ligações Reno, RTT semelhantes e um limite comum de 12 Mbit/s úteis.",
      ),
      table([
        ["Intervalo", "tuxY3", "tuxY2"],
        ["Antes", "11,8", "0"],
        ["Primeiro segundo", "9,1", "2,6"],
        ["Mais tarde", "6,2", "5,6"],
      ]),
      eq("Quota igual = 12 ÷ 2 = 6 Mbit/s", 1),
      eq("6,2 + 5,6 = 11,8 Mbit/s", 2),
    ],
    [
      "A tabela usa valores fictícios em megabits por segundo. A primeira ligação passou de onze vírgula oito para seis vírgula dois. Perdeu-se quase metade da capacidade do caminho? Faz uma previsão para uma divisão igual entre as duas ligações. Compara-a com o primeiro segundo e com o último intervalo.",
      "Metade de doze dá seis para cada uma. A segunda começa por explorar a capacidade disponível. Se ambas sofrerem perdas ao mesmo tempo e reduzirem as janelas para metade, a diferença entre elas também cai para metade. Depois, com tempos de ida e volta semelhantes, ambas somam aproximadamente o mesmo por ronda.",
      "No primeiro segundo em conjunto, a soma é onze vírgula sete. No último intervalo voltou a onze vírgula oito. Os dados são compatíveis com partilha do mesmo recurso. O TCP não garante uma divisão exata. Com RTT diferentes, por exemplo, a ligação que completa mais rondas por segundo pode crescer mais depressa.",
    ],
  ),
];
