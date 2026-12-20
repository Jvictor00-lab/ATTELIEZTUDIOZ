# Publicar Atellie ZtudioZ 7.0.4 no Vercel

## O que esta edição publica
Esta pasta contém somente o frontend público (HTML, CSS, JavaScript, ícones, manifest e Service Worker). O projeto original usa IndexedDB no navegador para guardar referências, paletas e projetos. Os dados ficam no navegador e na origem do site; eles não são enviados automaticamente ao Vercel.

O servidor Node incluído no ZIP original não foi incluído nesta versão estática. Portanto, recursos que dependam do servidor opcional (sincronização pessoal em nuvem e endpoints de servidor/IA) não ficam disponíveis apenas com esta publicação estática. Não coloque `.env`, senhas, chaves de API ou `.cloud-data` no repositório.

## Publicação
1. Extraia `Atellie-ZtudioZ-Vercel.zip` em uma pasta.
2. Crie um repositório no GitHub e envie o conteúdo extraído para a raiz do repositório (o `index.html` deve ficar na raiz).
3. Entre em https://vercel.com/ e conecte sua conta GitHub.
4. Escolha **Add New → Project**, importe o repositório e mantenha:
   - Framework Preset: **Other**
   - Root Directory: `./`
   - Build Command: deixe vazio / **Override** desativado
   - Output Directory: `./`
   - Install Command: deixe vazio / **Override** desativado
5. Clique em **Deploy**. Ao terminar, abra o domínio `.vercel.app` exibido.

## Antes de mudar de endereço
Exporte um backup pelo menu Backup do app antigo e guarde-o fora do computador. O IndexedDB é isolado por origem (protocolo/domínio/porta): o site no Vercel começa com armazenamento separado. Depois de abrir o novo domínio, importe o backup pelo próprio aplicativo.

## Observação
Este pacote prepara a publicação estática, mas não publica por conta própria: a implantação final exige acesso à sua conta Vercel/GitHub, que não está conectado nesta conversa.
