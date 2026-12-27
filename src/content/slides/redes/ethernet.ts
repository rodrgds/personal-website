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

const node = (x: number, y: number, w: number, name: string, color = "blue") =>
  box(x - w / 2, y - 46, w, 92, color) + txt(x, y, name, color, 43);

const fullDuplex = fig(
  255,
  "Estações A e B em portas distintas de um equipamento central",
  node(160, 115, 180, "A"),
  node(840, 115, 340, "Switch", "ink"),
  node(1520, 115, 180, "B"),
  arrow(250, 91, 664, 91, "blue"),
  arrow(1430, 91, 1016, 91, "orange"),
  arrow(664, 142, 250, 142, "orange"),
  arrow(1016, 142, 1430, 142, "blue"),
  txt(454, 210, "porta 1", "muted", 38),
  txt(1226, 210, "porta 2", "muted", 38),
);

export default [
  s(
    "O que mudou na Ethernet?",
    [
      row("Uma rede local, ou LAN, liga equipamentos próximos."),
      fig(
        386,
        "De um cabo coaxial comum a uma estrela de ligações individuais",
        line(70, 219, 708, 219, "ink", 10),
        ...["A", "B", "C"].map(
          (n, i) =>
            line(160 + i * 230, 118, 160 + i * 230, 218) +
            dot(160 + i * 230, 218, 10) +
            node(160 + i * 230, 77, 145, n),
        ),
        txt(390, 320, "Cabo partilhado"),
        at(
          1,
          ...["A", "B", "C"].map(
            (n, i) =>
              line(1020 + i * 248, 118, 1268, 190) +
              node(1020 + i * 248, 77, 145, n),
          ),
          node(1268, 235, 336, "Centro", "ink"),
          txt(1268, 347, "Estrela"),
        ),
      ),
      row("Ethernet (IEEE 802.3) e Wi-Fi (IEEE 802.11)", 2),
    ],
    [
      "Quando ligas o portátil por cabo à rede da faculdade, provavelmente usas Ethernet. É uma família de tecnologias para redes locais, em inglês Local Area Networks, ou LAN. Na primeira montagem, três computadores ligam-se ao mesmo cabo coaxial. Uma avaria nesse cabo podia deixar toda a sala sem rede.",
      "Passámos a ligar cada máquina por um cabo próprio a um equipamento central. É a topologia em estrela. Usamos frequentemente pares de cobre entrançados em ligações curtas e fibra ótica nas mais longas. Ainda precisamos de saber o que faz o centro para decidir se há colisões.",
      "O Instituto de Engenheiros Eletrotécnicos e Eletrónicos, conhecido pela sigla inglesa IEEE, identifica a família Ethernet por 802.3. A família de redes locais sem fios usada pelo Wi-Fi é a 802.11.",
    ],
  ),
  s(
    "O endereço é da interface",
    [
      row("Um endereço MAC Ethernet tem 48 bits."),
      fig(
        269,
        "Duas interfaces da mesma máquina com endereços diferentes",
        box(42, 19, 1596, 232, "muted"),
        txt(115, 74, "Portátil", "ink", 44, "start"),
        node(441, 171, 711, "Cabo   02:10:00:00:00:3A"),
        node(1235, 171, 711, "Wi-Fi   02:10:00:00:00:3B", "orange"),
      ),
      eq("6 bytes × 2 algarismos hexadecimais", 1),
      row("Difusão local · FF:FF:FF:FF:FF:FF", 2),
    ],
    [
      "Uma interface é o ponto de ligação de um equipamento à rede. O portátil é um só, mas tem uma para o cabo e outra para o Wi-Fi. Cada uma pode usar um endereço MAC diferente. Voltamos a encontrar a sigla do controlo de acesso ao meio. Aqui identifica o endereço usado pela camada de ligação para entregar uma trama na rede local. Os endereços do desenho são exemplos.",
      "Lê cada par de algarismos como um byte. Em hexadecimal tens os dez algarismos habituais e as letras A a F para os valores dez a quinze. Um algarismo representa quatro bits. Seis pares dão quarenta e oito bits.",
      "Para falar com uma interface em particular usas um endereço individual, ou unicast. Para chegar a todas as interfaces da rede local usas difusão, ou broadcast. O conjunto que recebe essa trama é o domínio de difusão. Todos os bits a um dão seis pares de F. Também existem endereços de grupo, chamados multicast.",
    ],
  ),
  s(
    "Abre uma trama Ethernet II",
    [
      row("Tamanhos em bytes, sem etiqueta de rede virtual."),
      fig(
        214,
        "Campos Ethernet II por ordem de transmissão, sem escala",
        ...(
          [
            [0, 310, "Destino", "6"],
            [310, 310, "Origem", "6"],
            [620, 220, "Tipo", "2"],
            [840, 610, "Dados + enchimento", "46 a 1 500"],
            [1450, 190, "FCS", "4"],
          ] as const
        ).map(
          ([x, w, label, n], i) =>
            box(20 + x, 14, w, 91, i === 3 ? "green" : "blue") +
            txt(20 + x + w / 2, 60, label, "ink", 42) +
            txt(20 + x + w / 2, 157, n, "muted", 43),
        ),
      ),
      eq("Mínimo · 14 + 46 + 4 = 64 bytes", 1),
      eq("Máximo habitual · 14 + 1 500 + 4 = 1 518", 1),
      row("O tipo identifica o protocolo que vem a seguir.", 2),
    ],
    [
      "Começa pela esquerda. A primeira morada que encontras é a do destino. Só depois vem a origem. Seguem-se dois bytes de tipo e o espaço para os dados. No fim, a sequência de verificação da trama, FCS, de Frame Check Sequence, guarda o resultado do cálculo de redundância cíclica que permite detetar erros.",
      "Somando os dois endereços e o tipo tens catorze bytes de cabeçalho. Se os dados ficarem aquém dos quarenta e seis, acrescentas enchimento. Os sessenta e quatro bytes mínimos correspondem aos quinhentos e doze bits da Ethernet clássica. A regra de tamanho manteve-se mesmo depois de as colisões desaparecerem das ligações modernas.",
      "Em Ethernet II, o campo tipo, ou EtherType, indica como interpretar os dados. No formato original da norma 802.3, a mesma posição indicava antes o comprimento dos dados, sem o enchimento.",
    ],
  ),
  s(
    "Onde começa a captura?",
    [
      row("O Wireshark mostra o que a placa entregou ao computador."),
      fig(
        378,
        "O intervalo entre duas tramas começa antes dos endereços e termina após a pausa obrigatória.",
        ...[
          ["8", "sincronização"],
          ["14", "cabeçalho"],
          ["46 a 1 500", "dados e enchimento"],
          ["4", "FCS"],
          ["12", "pausa"],
        ].map(([value, label], i) => {
          const x = [15, 315, 605, 1250, 1435][i],
            w = [300, 290, 645, 185, 230][i];
          const c = i === 0 || i === 4 ? "muted" : i === 3 ? "orange" : "blue";
          return (
            box(x, 100, w, 108, c) +
            txt(x + w / 2, 154, value, c, 52) +
            txt(x + w / 2, 54, label, "ink", 41)
          );
        }),
        at(
          1,
          line(315, 244, 1435, 244, "orange", 7),
          txt(875, 284, "trama", "orange", 42),
        ),
        at(
          2,
          line(315, 318, 1250, 318, "blue", 7),
          txt(783, 352, "captura sem FCS", "blue", 40),
        ),
      ),
      row("Os valores estão em tempos de byte.", 0),
      eq("Tempo entre inícios ≥ (8 + trama + 12) × 8 / C", 2),
    ],
    [
      "O Wireshark é um programa para ler capturas, ou seja, registos do tráfego observado. Aqui estamos na Ethernet clássica. Antes do primeiro endereço há sete bytes de preâmbulo para acertar o relógio e um delimitador para indicar o início. Depois da trama vem uma pausa mínima equivalente ao tempo de transmitir doze bytes. Durante a pausa não enviamos doze bytes de dados.",
      "A linha laranja começa no endereço de destino e termina com os quatro bytes da verificação. É esta distância que tens de usar quando a pergunta pede o tamanho da trama.",
      "A placa pode tirar a verificação antes de passar os dados ao programa. A linha azul fica mais curta. Já para saber quando pode começar a próxima transmissão precisamos de tudo, incluindo os dois intervalos a cinzento. A figura não está à escala. C continua a ser a capacidade em bits por segundo.",
    ],
  ),
  q(
    "Porque aparecem só 60 bytes?",
    [
      row("Uma trama Ethernet II leva 28 bytes de dados."),
      row(
        "Sem FCS na captura. A 100 Mbit/s, qual é o intervalo mínimo entre inícios de tramas?",
      ),
      eq("Enchimento = 46 − 28 = 18 bytes", 1),
      eq("Captura · 14 + 28 + 18 = 60 bytes", 2),
      eq("Trama · 60 + 4 = 64 bytes", 2),
      eq("(8 + 64 + 12) × 8 / 10⁸ s = 6,72 µs", 3),
    ],
    [
      "No Wireshark encontras uma trama de sessenta bytes. Um colega diz que está abaixo do mínimo. Verifica a conta sabendo que o enchimento ficou na captura. Depois calcula o tempo entre inícios de tramas consecutivas a cem megabits por segundo.",
      "O espaço para dados e enchimento tem de perfazer pelo menos quarenta e seis bytes. Temos vinte e oito, portanto acrescentamos dezoito. Esses bytes não pertencem à mensagem original.",
      "Na captura vês os catorze do cabeçalho e os quarenta e seis que se seguem. A placa já retirou os quatro finais. No cabo a trama tinha os sessenta e quatro exigidos.",
      "Só a trama demora quinhentos e doze bits a dividir por cem milhões, ou cinco vírgula doze microssegundos. Para envios seguidos acrescenta oito bytes de preâmbulo e delimitador inicial e uma pausa equivalente a doze bytes. São oitenta e quatro tempos de byte, ou seis vírgula setenta e dois microssegundos por envio.",
    ],
  ),
  q(
    "Que protocolo vem a seguir?",
    [
      row("Depois dos endereços lês 00 2E, 08 00 ou 08 06."),
      table(
        [
          ["Valor", "Interpretação"],
          ["00 2E", "Comprimento de 46 bytes"],
          ["08 00", "IPv4 · pacote de rede"],
          ["08 06", "ARP · resolução de endereços"],
        ],
        [0, 1, 2, 2],
      ),
      row("Até 1 500 indica comprimento. A partir de 1 536 indica tipo.", 0),
      row("Pedido de eco do ping → Ethernet II › IPv4 › ICMP", 3),
    ],
    [
      "Lê os dois bytes em hexadecimal nas três capturas. A regra usa números decimais. Até mil e quinhentos é comprimento, a partir de mil quinhentos e trinta e seis é tipo. Classifica os três valores. Para começar, converte o mais pequeno.",
      "Dois E vale duas vezes dezasseis mais catorze, ou quarenta e seis. É um comprimento. Os valores entre mil quinhentos e um e mil quinhentos e trinta e cinco ficam reservados.",
      "Zero oito zero zero identifica a versão quatro do protocolo Internet, IPv4. Zero oito zero seis identifica o protocolo de resolução de endereços, ARP, que permite descobrir o endereço MAC associado a um endereço de rede local.",
      "O comando ping testa a comunicação com mensagens de eco. Uma máquina pergunta à outra se está lá e espera uma resposta. Numa captura de ping sobre IPv4, abre o pacote IPv4 para encontrar o protocolo de mensagens de controlo da Internet, ICMP, e dentro dele o pedido de eco. O tipo Ethernet só identifica a camada imediatamente seguinte.",
    ],
  ),
  s(
    "Um hub repete os bits",
    [
      row("Um concentrador, ou hub, trabalha na camada física."),
      fig(
        324,
        "O sinal de A é repetido para B e C por duas portas do concentrador",
        node(157, 157, 200, "A"),
        node(818, 157, 270, "Hub", "ink"),
        node(1490, 68, 200, "B"),
        node(1490, 250, 200, "C"),
        arrow(257, 157, 680, 157, "blue", 8),
        at(
          1,
          arrow(953, 137, 1386, 68, "blue", 8),
          arrow(953, 177, 1386, 250, "blue", 8),
          txt(456, 98, "A para B", "blue"),
        ),
      ),
      row("C também recebe o sinal.", 1),
      row("Vários hubs interligados formam um só domínio de colisão.", 2),
    ],
    [
      "O centro da estrela pode ser um concentrador, habitualmente chamado hub. Imagina que A está a enviar uma trama dirigida exclusivamente a B. O hub recebe um sinal elétrico na porta de A. Precisa de esperar pelos primeiros seis bytes para saber o que fazer?",
      "Não. Regenera os bits e repete-os pelas restantes portas. C também recebe o sinal e a sua interface normalmente descarta a trama quando vê que o destino é B. Continuamos a ter um meio partilhado, apesar de cada máquina ter o seu próprio cabo.",
      "Chama-se domínio de colisão ao conjunto de interfaces cujas transmissões podem colidir entre si. Se ligares outro hub a este, os sinais continuam a propagar-se. Aumentas o número de portas disponíveis e manténs um único domínio de colisão.",
    ],
  ),
  s(
    "Uma ponte separa os segmentos",
    [
      row("Uma ponte, ou bridge, decide com base na trama."),
      fullDuplex,
      row("Um switch é uma ponte com várias portas.", 1),
      row("Full-duplex · enviar e receber ao mesmo tempo", 2),
      eq("1 Gbit/s em cada sentido", 2),
    ],
    [
      "Troca o concentrador por uma ponte. Agora o equipamento entende as tramas da camada de ligação e consegue decidir se uma trama precisa de passar para outro segmento. Uma colisão que ocorra num segmento partilhado fica desse lado. A ponte não a repete para os outros segmentos.",
      "O comutador Ethernet, ou switch, aplica esta ideia a várias portas. Cada computador continua a endereçar a trama ao destinatário. Não precisa de saber quantos comutadores existem pelo caminho. É comutação de pacotes. O switch usa endereços MAC para encaminhar cada trama, sem consultar o IP nem reservar um circuito.",
      "Segue as setas numa ligação ponto a ponto em full-duplex. Os dois extremos podem emitir ao mesmo tempo, sem colisão e sem CSMA/CD. Se a porta for de um gigabit por segundo, podes enviar a esse débito e receber outro tanto. Um único sentido continua limitado a um gigabit por segundo.",
    ],
  ),
  q(
    "B tem de esperar por A?",
    [
      row("A transmite para B. B tem uma trama pronta para A."),
      table(
        [
          ["Ligação", "Decisão de B"],
          ["Hub, A já se ouve", "Escuta até ficar livre"],
          ["Switch, full-duplex", "Transmite já"],
          ["Hub, A ainda não se ouve", "Pode transmitir e colidir"],
        ],
        [0, 1, 2, 3],
      ),
      row("Compara um hub com um switch em full-duplex.", 0),
    ],
    [
      "Antes de olhar para os endereços, pergunta se o canal é partilhado. Se for, o sinal de A já chegou a B? Assume que B não tem nenhuma espera pendente e que, na ligação dedicada, a sua saída está livre.",
      "Com um hub e o sinal de A já presente, B deteta a portadora. Espera que o meio fique livre e respeita a pausa entre tramas antes de transmitir.",
      "Com portas distintas do switch em full-duplex, B pode enviar enquanto recebe a trama de A. O facto de ser o destinatário de A não muda a decisão. A menção de CSMA/CD num enunciado não obriga a usá-lo numa ligação full-duplex.",
      "Se o meio for partilhado e A tiver começado há tão pouco tempo que B ainda ouve silêncio, B pode começar e provocar uma colisão. É precisamente o caso que motivou a janela de ida e volta.",
    ],
  ),
  q(
    "Sem colisões, porquê uma fila?",
    [
      row(
        "A fila começa vazia. Durante 0,2 s chegam três fluxos de 40 Mbit/s à saída de 100 Mbit/s. Quantos bytes ficam à espera?",
      ),
      fig(
        290,
        "Três fluxos competem pela capacidade de uma única saída",
        ...[54, 145, 236].map(
          (y) =>
            txt(195, y, "40 Mbit/s") +
            arrow(356, y, 664, 143 + (y - 145) * 0.4, "blue", 6),
        ),
        node(850, 145, 360, "Switch", "ink"),
        arrow(1031, 145, 1379, 145, "orange", 8),
        txt(1514, 145, "100 Mbit/s", "orange", 42),
      ),
      eq("3 × 40 − 100 = 20 Mbit/s", 1),
      eq("Em 0,2 s · 4 Mbit = 500 000 bytes", 2),
    ],
    [
      "Todas as portas funcionam em full-duplex. A fila começa vazia e tem espaço suficiente. Durante duzentos milissegundos chegam três fluxos contínuos, todos para a mesma saída. Trabalha com débitos efetivos comparáveis, ignorando a divisão em tramas. Quantos bytes ficam à espera?",
      "Entram cento e vinte megabits por segundo. A saída só consegue escoar cem. Os vinte que sobram por segundo acumulam-se no comutador. O problema nasce da escolha da mesma saída, mesmo que cada cabo funcione perfeitamente.",
      "Multiplica vinte megabits por segundo por zero vírgula dois segundos. São quatro milhões de bits. Divide por oito e obténs quinhentos mil bytes. Se a memória disponível for menor, o switch pode perder tramas. A deteção de colisões não resolve uma fila cheia.",
    ],
  ),
  pausa(
    "Quantas tramas por segundo?",
    [
      row(
        "Ethernet II a 100 Mbit/s, em full-duplex. Uma captura sem FCS mostra, alternadamente, tramas de 60 B e de 460 B. A placa processa 50 000 tramas/s.",
      ),
      row(
        "Num sentido, que limite se atinge primeiro? Conta 8 B de sincronização e 12 tempos de byte entre tramas.",
      ),
      row("Um par ocupa (60 + 24) + (460 + 24) = 568 tempos de byte.", 1),
      row("100 000 000 / (568 × 8) ≈ 22 007 pares/s", 2),
      eq("≈ 44 014 tramas/s · limita a ligação", 3),
    ],
    [
      "Temos um limite em bits por segundo e outro em tramas por segundo. A captura já inclui o cabeçalho Ethernet e o eventual enchimento. Queremos um ritmo sustentado, com o menor intervalo permitido. Calcula qual dos dois limites aparece primeiro.",
      "Vou trabalhar com pares porque os tamanhos alternam. A cada tamanho visto na captura somo quatro bytes de FCS, oito de sincronização e doze tempos de byte de pausa. Incluo a pausa depois da segunda trama, já a pensar no par seguinte.",
      "Multiplico por oito para converter a ocupação do par em tempos de bit. Dividir os cem milhões por esse número dá pouco mais de vinte e dois mil pares por segundo.",
      "São duas tramas por par. A linha permite cerca de quarenta e quatro mil tramas por segundo e a placa dá conta de cinquenta mil. Mesmo que trocasses de placa, este tráfego continuaria limitado pelo cabo.",
    ],
  ),
  s(
    "Como aprende um switch?",
    [
      row("Chega pela porta 3 uma trama de A para B."),
      fig(
        216,
        "O endereço de origem atualiza a tabela e o destino é procurado nessa tabela",
        node(288, 61, 445, "Destino B", "orange"),
        node(772, 61, 445, "Origem A"),
        node(1310, 61, 560, "Dados e verificação", "muted"),
        at(
          1,
          arrow(772, 109, 772, 151, "blue"),
          txt(772, 184, "Aprende A → 3", "blue", 40),
        ),
        at(
          2,
          arrow(288, 109, 288, 151, "orange"),
          txt(288, 184, "Procura B", "orange", 40),
        ),
      ),
      table(
        [
          ["Resultado da procura", "Portas de saída"],
          ["B noutra porta", "Só essa porta"],
          ["B na porta 3", "Nenhuma"],
          ["B desconhecido", "Restantes portas do domínio"],
        ],
        [2, 2, 2, 3],
      ),
    ],
    [
      "Um switch acabado de ligar não sabe onde estão as máquinas. A única certeza que tem ao receber esta trama é por onde se chega à origem. A trama entrou pela porta três. Se quisermos responder a A, em que direção devemos enviá-la?",
      "Na tabela de encaminhamento fica a associação entre o endereço MAC de A e a porta três. Se já existia, o switch atualiza a porta e renova o prazo de validade. Só aprendeu a localização de A.",
      "Agora procura o destino B. Se souber a porta, envia uma cópia para lá. Se for a própria entrada, filtra a trama. O segmento de origem já a viu.",
      "Se não conhecer B, faz inundação, ou flooding. Envia uma cópia por cada outra porta ativa autorizada do mesmo domínio. O endereço de destino continua a ser B. A inundação não transforma uma trama individual em broadcast.",
    ],
  ),
  q(
    "Três tramas, que portas?",
    [
      row("Tabela vazia · A na porta 1, B na 2, C na 3 e D na 4"),
      row("Por ordem, A envia a C, C responde e B envia a C."),
      table(
        [
          ["Trama", "Aprende", "Saídas"],
          ["A → C", "A na 1", "2, 3 e 4"],
          ["C → A", "C na 3", "1"],
          ["B → C", "B na 2", "3"],
        ],
        [0, 1, 2, 3],
      ),
      row("D recebeu uma cópia. O switch sabe onde está D?", 3),
    ],
    [
      "Desenha duas colunas no papel. Numa guardas as associações aprendidas. Na outra escreves as portas por onde sai cada trama. As quatro portas pertencem à mesma rede e nenhuma entrada expira durante o exercício. No fim, tenta dizer quais os endereços que ainda faltam.",
      "Primeiro o switch aprende A na porta um. Ainda não conhece C. Inunda pelas portas dois, três e quatro, mesmo que tu, olhando para o desenho da rede, saibas perfeitamente onde está C.",
      "A resposta de C entra pela três. Agora o switch aprende C e já encontra A na tabela. Segue uma única cópia pela porta um.",
      "B entra pela dois. O destino C já foi aprendido na resposta anterior, portanto basta a porta três. D recebeu uma cópia da primeira trama, mas nunca enviou nada. Continua ausente da tabela.",
    ],
  ),
  q(
    "Que máquinas recebem a trama?",
    [
      row("A e B partilham um hub. O switch já aprendeu B na porta 1."),
      fig(
        321,
        "A e B ligados à porta 1 por um concentrador e C ligado à porta 2",
        node(120, 65, 155, "A"),
        node(120, 252, 155, "B"),
        node(564, 158, 270, "Hub", "ink"),
        node(1090, 158, 310, "Switch", "ink"),
        node(1550, 158, 155, "C"),
        arrow(200, 65, 427, 139, "blue"),
        line(200, 252, 427, 177, "muted"),
        line(699, 158, 935, 158, "muted"),
        line(1245, 158, 1472, 158, "muted"),
        txt(877, 101, "1"),
        txt(1300, 101, "2"),
        at(
          1,
          arrow(427, 177, 200, 252, "blue", 7),
          arrow(699, 158, 935, 158, "blue", 7),
        ),
        at(2, txt(1090, 261, "A → 1 e B → 1", "green")),
      ),
      row("A envia a B. O que recebe C? E o que fica na tabela?"),
      row("O switch filtra a trama. C não a recebe.", 2),
    ],
    [
      "Até aqui cada porta tinha uma máquina. Agora há um concentrador entre duas máquinas e a porta um. O switch conhece B. A envia uma trama individual para B. Antes de decidir se a trama passa para C, segue os bits apenas até ao concentrador.",
      "O hub repete o que recebe de A para as duas outras ligações. Uma cópia chega diretamente a B. A outra chega ao switch pela porta um. Repara que, nesta altura, B já recebeu o que precisava.",
      "O switch aprende A na porta um e consulta B. B também está na um. Não envia nada pela dois nem devolve uma cópia à entrada. É perfeitamente válido haver vários endereços associados à mesma porta. A tabela é consultada pelo endereço, não pelo número da porta.",
    ],
  ),
  q(
    "Por que porta se chega a A?",
    [
      row("Entradas expiram 60 s após a última trama da origem."),
      row(
        "A envia pela porta 1 aos 0 s e pela 4 aos 40 s. B, na 2, envia a A aos 70 e 105 s.",
      ),
      table(
        [
          ["Instante", "Entrada de A", "Decisão para B → A"],
          ["40 s", "A passa para 4", "Ainda não chegou"],
          ["70 s", "30 s de idade", "Sai pela 4"],
          ["105 s", "Já expirou", "Inundação"],
        ],
        [0, 1, 2, 3],
      ),
      row("Usar A como destino não renova a entrada.", 3),
    ],
    [
      "Imagina que tiras o cabo de A de uma tomada e o ligas noutra. O switch não recebe avisos adicionais, só observa estas tramas. B está na porta dois. O que acontece a cada uma das duas tramas de B? Usa o prazo de sessenta segundos dado para este exercício.",
      "Aos quarenta segundos o endereço de origem é novamente A, mas desta vez na porta quatro. O switch substitui a associação anterior e recomeça a contar a idade dessa entrada.",
      "Aos setenta, só passaram trinta segundos desde a última trama emitida por A. A entrada é válida e a trama de B sai pela quatro. O switch também aprende B na dois.",
      "Aos cento e cinco já passaram sessenta e cinco segundos desde que A falou. A utilização da entrada como destino não a renovou. Sem uma resposta de A entretanto, o switch volta a inundar pelas restantes portas do domínio.",
    ],
  ),
  q(
    "O primeiro ping no laboratório",
    [
      row(
        "tuxY3 faz ping a tuxY4 na mesma rede. A tabela ARP de tuxY3 está vazia. Há resposta.",
      ),
      row("Capturas em if_e1 de tuxY3. Quem recebe cada trama?"),
      table(
        [
          ["Mensagem", "Origem", "Destino Ethernet"],
          ["Pedido ARP", "tuxY3", "FF:FF:FF:FF:FF:FF"],
          ["Resposta ARP", "tuxY4", "MAC de tuxY3"],
          ["Pedido de eco", "tuxY3", "MAC de tuxY4"],
          ["Resposta de eco", "tuxY4", "MAC de tuxY3"],
        ],
        [0, 1, 2, 3, 3],
      ),
    ],
    [
      "Na bancada, tux é o nome das máquinas, Y indica o grupo e if_e1 é a primeira interface. A tabela ARP guarda os pares de endereços IPv4 e MAC que já descobrimos. Em tuxY3 arrancas a captura nessa interface e fazes ping ao endereço IPv4 de tuxY4. Assume que há resposta. Conheces o endereço de rede de tuxY4, mas ainda te falta o endereço Ethernet. Que mensagem aparece primeiro?",
      "O pedido ARP pergunta quem tem aquele endereço IPv4. Como ainda não sabemos a quem dirigir a trama, o destino Ethernet tem todos os bits a um. O switch aprende a origem tuxY3.",
      "tuxY4 reconhece o endereço pedido e responde diretamente a tuxY3. Essa resposta permite ao switch aprender tuxY4 e a tuxY3 guardar a correspondência entre endereços.",
      "Agora podem seguir o pedido de eco e a resposta, ambos individuais. Se repetires o ping logo a seguir, a correspondência pode continuar guardada. Nesse caso a captura nova pode começar diretamente pelo eco.",
    ],
  ),
  s(
    "Duas pontes na mesma caixa",
    [
      row("Na segunda experiência, separam-se as portas do switch."),
      fig(
        360,
        "A bridgeY0 contém tuxY3 e tuxY4. A bridgeY1 contém tuxY2.",
        box(36, 24, 1608, 170, "muted"),
        node(564, 109, 960, "bridgeY0"),
        node(1355, 109, 484, "bridgeY1", "orange"),
        ...["tuxY3", "tuxY4", "tuxY2"].map((n, i) => {
          const x = [286, 843, 1355][i];
          return (
            line(x, 155, x, 249, "muted") +
            node(x, 297, 344, n, i === 2 ? "orange" : "blue")
          );
        }),
        at(
          1,
          arrow(286, 249, 286, 159, "blue", 9),
          arrow(843, 159, 843, 249, "blue", 9),
        ),
      ),
      row("Difusão de tuxY3 → chega a tuxY4.", 1),
      row("Difusão de tuxY2 → fica na bridgeY1.", 2),
    ],
    [
      "Olha para o retângulo exterior como um único equipamento físico. Retiramos as portas da ponte inicial e colocamos duas na bridgeY0 e uma na bridgeY1. Cada ponte funciona em separado. Inicia uma captura em if_e1 em cada uma das três máquinas e imagina que tuxY3 envia uma trama de difusão.",
      "A trama entra na bridgeY0. A outra porta dessa ponte leva a tuxY4. É aí que deves procurar a cópia. Um computador pode receber um pedido de eco em difusão e estar configurado para não responder. Confirma a chegada na captura.",
      "Inverte o teste. Quando tuxY2 envia uma difusão, esta fica na bridgeY1. Nenhuma das outras duas interfaces a vê. Só mais tarde ligamos a segunda interface de tuxY4 à outra ponte e configuramos o encaminhamento entre redes. Aqui ainda não existe esse caminho.",
    ],
  ),
  escolha(
    "A porta partilhada",
    "Um hub com A e B liga-se à porta 1 de um switch. C está na 2 e D na 3. Tabela vazia. Primeiro A envia a C, depois B envia a A e por fim C envia a B. Por onde saem as duas últimas tramas do switch?",
    ["2 e 3 · só 1", "nenhuma · 1 e 3", "2 e 3 · 1 e 3", "nenhuma · só 1"],
    "D",
    "Após a segunda entrada, a tabela contém A → 1 e B → 1.",
    [
      "Faz duas colunas no papel. Numa escreve o que o switch aprende, na outra as portas de saída. As três tramas são individuais e não há expiração. O que A consegue ouvir no hub e o que o switch decide reenviar são observações diferentes.",
      "Na primeira trama, o switch aprende A na porta um. Na segunda aprende B nessa mesma porta. Ao procurar A descobre que o destino já está no segmento por onde a trama entrou. A ouviu B através do hub.",
      "O switch não repete essa segunda trama. Na terceira já conhece B, mesmo tendo filtrado a trama anterior. Por isso só a porta um transmite. Quem escolheu a segunda opção assumiu que uma trama filtrada não ensinava nada ao switch.",
    ],
  ),
  s(
    "Uma LAN virtual por grupo",
    [
      row("VLAN · Virtual LAN · um domínio de difusão por grupo"),
      fig(
        310,
        "Seis portas intercaladas, três por rede virtual",
        box(26, 22, 1628, 263, "muted"),
        ...[10, 20, 10, 20, 20, 10].map((v, i) => {
          const x = 183 + 262 * i;
          return (
            txt(x, 80, "Porta " + (i + 1), "ink", 38) +
            node(x, 172, 221, "VLAN " + v, v === 10 ? "blue" : "orange")
          );
        }),
        at(
          1,
          ...[2, 5].map((i) =>
            arrow(183 + 262 * i, 221, 183 + 262 * i, 292, "blue", 8),
          ),
        ),
      ),
      row("Uma difusão que entra na porta 1 sai na 3 e na 6.", 1),
      row("A aprendizagem tem em conta a rede virtual.", 2),
    ],
    [
      "Podemos conseguir uma separação semelhante à das duas pontes agrupando portas em redes locais virtuais, ou VLANs. Na configuração desenhada, cada porta liga uma máquina a uma única VLAN. Chamamos-lhe porta de acesso. As tomadas podem estar intercaladas na mesma sala. Segue os números, mesmo que não distingas as cores.",
      "Uma trama de difusão entra pela porta um. O switch identifica a VLAN dez pela porta de entrada. Procura outras portas dessa VLAN e encontra a três e a seis. As portas da vinte ficam de fora, mesmo que o destino tenha todos os bits a um.",
      "Com uma tabela por VLAN, o switch procura o endereço MAC apenas na tabela desse grupo. Uma entrada aprendida na vinte não resolve uma procura na dez. Para comunicar entre estas redes precisamos de encaminhamento na camada de rede.",
    ],
  ),
  q(
    "Como atravessar dois switches?",
    [
      row("As VLANs 10 e 20 partilham um tronco."),
      fig(
        289,
        "A e C na VLAN 10. B e D na 20. Dois switches ligados por um tronco.",
        ...["A · 10", "B · 20", "C · 10", "D · 20"].map((v, i) => {
          const left = i < 2,
            y = i % 2 ? 234 : 55;
          return (
            line(
              left ? 249 : 1431,
              y,
              left ? 355 : 1325,
              i % 2 ? 183 : 136,
              "muted",
            ) + node(left ? 147 : 1533, y, 204, v, i % 2 ? "orange" : "blue")
          );
        }),
        node(480, 160, 250, "S1", "ink"),
        node(1200, 160, 250, "S2", "ink"),
        line(605, 160, 1075, 160, "muted", 8),
        txt(840, 80, "Tronco", "ink", 42),
        at(
          1,
          arrow(605, 160, 1075, 160, "blue", 10),
          txt(840, 234, "Etiqueta 10", "blue", 42),
        ),
        at(2, arrow(1325, 136, 1431, 55, "blue", 8)),
      ),
      row("A envia uma difusão. Chega a C, a D ou aos dois?"),
      row("802.1Q · mais 4 bytes entre origem e tipo", 1),
      row("Só C recebe a trama, já sem etiqueta.", 2),
    ],
    [
      "Agora tens dois comutadores, S1 e S2, ligados por um único cabo que transporta as duas redes virtuais. Chamamos tronco a essa ligação. A envia uma difusão. Como pode S2 saber se a deve entregar a C ou a D, se o destino é o mesmo nas duas redes?",
      "Configurámos o tronco para etiquetar ambas as VLANs. S1 insere uma etiqueta da norma 802.1Q entre o endereço de origem e o tipo original. São quatro bytes adicionais, incluindo o identificador da VLAN dez. A sequência de verificação é recalculada.",
      "S2 lê a etiqueta e considera apenas a VLAN dez. Exclui a entrada e sobra a porta de C. A etiqueta sai antes de entregar a trama nessa porta de acesso. D não recebe nada. Se C responder, S2 já aprendeu que chega a A pelo tronco.",
    ],
  ),
  q(
    "E se houver dois caminhos?",
    [
      row("Três switches na mesma VLAN, todas as portas ativas."),
      fig(
        400,
        "Triângulo de switches, com duas cópias de uma difusão a percorrer o ciclo",
        node(144, 196, 157, "A"),
        line(223, 196, 424, 196, "muted"),
        line(675, 176, 1120, 66, "muted"),
        line(675, 216, 1120, 329, "muted"),
        line(1245, 112, 1245, 283, "muted"),
        node(550, 196, 250, "S1", "ink"),
        node(1245, 66, 250, "S2", "ink"),
        node(1245, 329, 250, "S3", "ink"),
        at(
          1,
          arrow(223, 196, 424, 196, "blue", 8),
          arrow(675, 176, 1120, 66, "blue", 8),
          arrow(675, 216, 1120, 329, "orange", 8),
        ),
        at(
          2,
          arrow(1207, 112, 1207, 283, "blue", 8),
          arrow(1283, 283, 1283, 112, "orange", 8),
          txt(1472, 192, "cópias", "red", 41),
        ),
      ),
      row("A envia uma difusão. Quando param as cópias?"),
      row("Uma árvore ativa elimina o ciclo.", 3),
    ],
    [
      "A redundância ajuda se um cabo se partir. Mas pensa no que acontece com todos os cabos ativos, sem qualquer mecanismo para evitar ciclos. A envia uma única trama de difusão. Aplica em cada switch a regra de excluir apenas a porta de entrada.",
      "S1 recebe a trama de A e envia uma cópia para S2 e outra para S3. Até aqui não há nada de estranho. Agora segue só a cópia que chegou a S2.",
      "S2 envia-a a S3, que a devolve a S1. A outra percorre o caminho inverso. A trama Ethernet não tem um contador de saltos que a faça expirar. As cópias podem circular indefinidamente e ainda baralhar a aprendizagem da origem A.",
      "Podemos manter a ligação física de reserva e bloquear a passagem de dados numa das portas do ciclo. Os caminhos ativos formam então uma árvore. Mais à frente vamos ver como os comutadores escolhem essa árvore.",
    ],
  ),
];
