// Tác dụng: Taxonomy ≥ 200 SkillNode, mỗi node ≥ 3 alias (kể cả tiếng Việt không dấu).
import SkillNode from '../models/skill-node.model';
import { normalize } from '../services/taxonomy/SkillNormalizer';

type SeedSkillNode = {
  code: string;
  name: { en: string; vi: string };
  kind:
    | 'LANGUAGE'
    | 'FRAMEWORK'
    | 'LIBRARY'
    | 'TOOL'
    | 'PLATFORM'
    | 'CONCEPT'
    | 'DATABASE'
    | 'METHODOLOGY'
    | 'SOFT_SKILL'
    | 'DOMAIN';
  aliases: string[];
};

// Full taxonomy (P0-11). Target: >= 200 nodes, each with >= 3 aliases, and
// Vietnamese non-diacritic aliases on every node where a natural VN term exists
// (concepts, methodologies, soft skills, domains). Expand via the admin taxonomy
// screen (P0-12) or by appending to this list.
// F-02: export để test khớp nhầm chạy trên đúng taxonomy thật (tests/taxonomy/skill-normalizer-false-match.unit.test.ts).
export const skillNodes: SeedSkillNode[] = [
  // Languages
  { code: 'JAVASCRIPT', name: { en: 'JavaScript', vi: 'JavaScript' }, kind: 'LANGUAGE', aliases: ['javascript', 'js', 'ecmascript'] },
  { code: 'TYPESCRIPT', name: { en: 'TypeScript', vi: 'TypeScript' }, kind: 'LANGUAGE', aliases: ['typescript', 'ts', 'type script'] },
  { code: 'PYTHON', name: { en: 'Python', vi: 'Python' }, kind: 'LANGUAGE', aliases: ['python', 'py', 'python3'] },
  { code: 'JAVA', name: { en: 'Java', vi: 'Java' }, kind: 'LANGUAGE', aliases: ['java', 'core java', 'java language'] },
  { code: 'CSHARP', name: { en: 'C#', vi: 'C#' }, kind: 'LANGUAGE', aliases: ['c#', 'csharp', 'c sharp'] },
  { code: 'GOLANG', name: { en: 'Go', vi: 'Go' }, kind: 'LANGUAGE', aliases: ['go', 'golang', 'go lang'] },
  { code: 'PHP', name: { en: 'PHP', vi: 'PHP' }, kind: 'LANGUAGE', aliases: ['php', 'php language', 'hypertext preprocessor'] },
  { code: 'RUBY', name: { en: 'Ruby', vi: 'Ruby' }, kind: 'LANGUAGE', aliases: ['ruby', 'ruby language', 'ruby lang'] },
  { code: 'KOTLIN', name: { en: 'Kotlin', vi: 'Kotlin' }, kind: 'LANGUAGE', aliases: ['kotlin', 'kotlin lang', 'kotlinlang'] },
  { code: 'SWIFT', name: { en: 'Swift', vi: 'Swift' }, kind: 'LANGUAGE', aliases: ['swift', 'swift lang', 'swiftlang'] },
  { code: 'CPP', name: { en: 'C++', vi: 'C++' }, kind: 'LANGUAGE', aliases: ['c++', 'cpp', 'c plus plus'] },
  { code: 'RUST', name: { en: 'Rust', vi: 'Rust' }, kind: 'LANGUAGE', aliases: ['rust', 'rust lang', 'rustlang'] },
  { code: 'HTML_CSS', name: { en: 'HTML/CSS', vi: 'HTML/CSS' }, kind: 'LANGUAGE', aliases: ['html', 'css', 'html5', 'css3', 'html/css'] },
  { code: 'SQL', name: { en: 'SQL', vi: 'SQL' }, kind: 'LANGUAGE', aliases: ['sql', 'structured query language', 'truy van sql'] },
  { code: 'SCALA', name: { en: 'Scala', vi: 'Scala' }, kind: 'LANGUAGE', aliases: ['scala', 'scala lang', 'scalalang'] },
  { code: 'PERL', name: { en: 'Perl', vi: 'Perl' }, kind: 'LANGUAGE', aliases: ['perl', 'perl language', 'perl5'] },
  { code: 'DART', name: { en: 'Dart', vi: 'Dart' }, kind: 'LANGUAGE', aliases: ['dart', 'dart lang', 'dartlang'] },
  { code: 'R_LANG', name: { en: 'R', vi: 'R' }, kind: 'LANGUAGE', aliases: ['r language', 'r lang', 'rlang'] },
  { code: 'OBJECTIVE_C', name: { en: 'Objective-C', vi: 'Objective-C' }, kind: 'LANGUAGE', aliases: ['objective-c', 'objective c', 'objc'] },
  { code: 'POWERSHELL', name: { en: 'PowerShell', vi: 'PowerShell' }, kind: 'LANGUAGE', aliases: ['powershell', 'power shell', 'ps1'] },
  { code: 'GROOVY', name: { en: 'Groovy', vi: 'Groovy' }, kind: 'LANGUAGE', aliases: ['groovy', 'groovy lang', 'groovylang'] },
  { code: 'ELIXIR', name: { en: 'Elixir', vi: 'Elixir' }, kind: 'LANGUAGE', aliases: ['elixir', 'elixir lang', 'elixirlang'] },
  { code: 'HASKELL', name: { en: 'Haskell', vi: 'Haskell' }, kind: 'LANGUAGE', aliases: ['haskell', 'haskell lang', 'haskelllang'] },
  { code: 'LUA', name: { en: 'Lua', vi: 'Lua' }, kind: 'LANGUAGE', aliases: ['lua', 'lua lang', 'lualang'] },
  { code: 'SOLIDITY', name: { en: 'Solidity', vi: 'Solidity' }, kind: 'LANGUAGE', aliases: ['solidity', 'solidity lang', 'smart contract language'] },
  { code: 'CLOJURE', name: { en: 'Clojure', vi: 'Clojure' }, kind: 'LANGUAGE', aliases: ['clojure', 'clojure lang', 'clojurelang'] },
  { code: 'FSHARP', name: { en: 'F#', vi: 'F#' }, kind: 'LANGUAGE', aliases: ['f#', 'fsharp', 'f sharp'] },
  { code: 'ASSEMBLY', name: { en: 'Assembly', vi: 'Hợp ngữ' }, kind: 'LANGUAGE', aliases: ['assembly', 'asm', 'hop ngu'] },
  { code: 'VBA', name: { en: 'VBA', vi: 'VBA' }, kind: 'LANGUAGE', aliases: ['vba', 'visual basic for applications', 'visual basic'] },

  // Frameworks
  { code: 'REACT', name: { en: 'React', vi: 'React' }, kind: 'FRAMEWORK', aliases: ['react', 'reactjs', 'react.js'] },
  { code: 'REACT_HOOKS', name: { en: 'React Hooks', vi: 'React Hooks' }, kind: 'CONCEPT', aliases: ['react hooks', 'hooks', 'reacthooks'] },
  { code: 'VUEJS', name: { en: 'Vue.js', vi: 'Vue.js' }, kind: 'FRAMEWORK', aliases: ['vue', 'vuejs', 'vue.js'] },
  { code: 'ANGULAR', name: { en: 'Angular', vi: 'Angular' }, kind: 'FRAMEWORK', aliases: ['angular', 'angularjs', 'angular framework'] },
  { code: 'NEXTJS', name: { en: 'Next.js', vi: 'Next.js' }, kind: 'FRAMEWORK', aliases: ['next', 'nextjs', 'next.js'] },
  { code: 'NODEJS', name: { en: 'Node.js', vi: 'Node.js' }, kind: 'PLATFORM', aliases: ['node', 'nodejs', 'node.js'] },
  { code: 'EXPRESS', name: { en: 'Express.js', vi: 'Express.js' }, kind: 'FRAMEWORK', aliases: ['express', 'expressjs', 'express.js'] },
  { code: 'NESTJS', name: { en: 'NestJS', vi: 'NestJS' }, kind: 'FRAMEWORK', aliases: ['nest', 'nestjs', 'nest.js'] },
  { code: 'SPRING_BOOT', name: { en: 'Spring Boot', vi: 'Spring Boot' }, kind: 'FRAMEWORK', aliases: ['spring', 'spring boot', 'springboot'] },
  { code: 'DJANGO', name: { en: 'Django', vi: 'Django' }, kind: 'FRAMEWORK', aliases: ['django', 'django framework', 'django python'] },
  { code: 'FLASK', name: { en: 'Flask', vi: 'Flask' }, kind: 'FRAMEWORK', aliases: ['flask', 'flask framework', 'flask python'] },
  { code: 'ASPNET', name: { en: 'ASP.NET', vi: 'ASP.NET' }, kind: 'FRAMEWORK', aliases: ['asp.net', 'aspnet', 'asp net'] },
  { code: 'LARAVEL', name: { en: 'Laravel', vi: 'Laravel' }, kind: 'FRAMEWORK', aliases: ['laravel', 'laravel framework', 'laravel php'] },
  { code: 'REACT_NATIVE', name: { en: 'React Native', vi: 'React Native' }, kind: 'FRAMEWORK', aliases: ['react native', 'reactnative', 'rn'] },
  { code: 'FLUTTER', name: { en: 'Flutter', vi: 'Flutter' }, kind: 'FRAMEWORK', aliases: ['flutter', 'flutter framework', 'flutter dart'] },
  { code: 'TAILWIND', name: { en: 'Tailwind CSS', vi: 'Tailwind CSS' }, kind: 'LIBRARY', aliases: ['tailwind', 'tailwindcss', 'tailwind framework'] },
  { code: 'SVELTE', name: { en: 'Svelte', vi: 'Svelte' }, kind: 'FRAMEWORK', aliases: ['svelte', 'svelte.js', 'sveltejs'] },
  { code: 'SVELTEKIT', name: { en: 'SvelteKit', vi: 'SvelteKit' }, kind: 'FRAMEWORK', aliases: ['sveltekit', 'svelte kit', 'svelte-kit'] },
  { code: 'GATSBY', name: { en: 'Gatsby', vi: 'Gatsby' }, kind: 'FRAMEWORK', aliases: ['gatsby', 'gatsbyjs', 'gatsby.js'] },
  { code: 'REMIX', name: { en: 'Remix', vi: 'Remix' }, kind: 'FRAMEWORK', aliases: ['remix', 'remix.run', 'remixjs'] },
  { code: 'FASTAPI', name: { en: 'FastAPI', vi: 'FastAPI' }, kind: 'FRAMEWORK', aliases: ['fastapi', 'fast api', 'fastapi python'] },
  { code: 'RAILS', name: { en: 'Ruby on Rails', vi: 'Ruby on Rails' }, kind: 'FRAMEWORK', aliases: ['rails', 'ruby on rails', 'ror'] },
  { code: 'SYMFONY', name: { en: 'Symfony', vi: 'Symfony' }, kind: 'FRAMEWORK', aliases: ['symfony', 'symfony framework', 'symfony php'] },
  { code: 'CODEIGNITER', name: { en: 'CodeIgniter', vi: 'CodeIgniter' }, kind: 'FRAMEWORK', aliases: ['codeigniter', 'code igniter', 'codeigniter php'] },
  { code: 'MICRONAUT', name: { en: 'Micronaut', vi: 'Micronaut' }, kind: 'FRAMEWORK', aliases: ['micronaut', 'micronaut framework', 'micronaut java'] },
  { code: 'QUARKUS', name: { en: 'Quarkus', vi: 'Quarkus' }, kind: 'FRAMEWORK', aliases: ['quarkus', 'quarkus framework', 'quarkus java'] },
  { code: 'BLAZOR', name: { en: 'Blazor', vi: 'Blazor' }, kind: 'FRAMEWORK', aliases: ['blazor', 'blazor framework', 'blazor dotnet'] },
  { code: 'KOAJS', name: { en: 'Koa.js', vi: 'Koa.js' }, kind: 'FRAMEWORK', aliases: ['koa', 'koajs', 'koa.js'] },

  // Libraries
  { code: 'REDUX', name: { en: 'Redux', vi: 'Redux' }, kind: 'LIBRARY', aliases: ['redux', 'redux toolkit', 'redux js'] },
  { code: 'JQUERY', name: { en: 'jQuery', vi: 'jQuery' }, kind: 'LIBRARY', aliases: ['jquery', 'jquery js', 'jquery library'] },
  { code: 'JEST', name: { en: 'Jest', vi: 'Jest' }, kind: 'LIBRARY', aliases: ['jest', 'jest testing', 'jestjs'] },
  { code: 'MOCHA', name: { en: 'Mocha', vi: 'Mocha' }, kind: 'LIBRARY', aliases: ['mocha', 'mocha js', 'mochajs'] },
  { code: 'CYPRESS', name: { en: 'Cypress', vi: 'Cypress' }, kind: 'TOOL', aliases: ['cypress', 'cypress io', 'cypress test'] },
  { code: 'SELENIUM', name: { en: 'Selenium', vi: 'Selenium' }, kind: 'TOOL', aliases: ['selenium', 'selenium webdriver', 'selenium test'] },
  { code: 'TENSORFLOW', name: { en: 'TensorFlow', vi: 'TensorFlow' }, kind: 'LIBRARY', aliases: ['tensorflow', 'tensor flow', 'tf'] },
  { code: 'PYTORCH', name: { en: 'PyTorch', vi: 'PyTorch' }, kind: 'LIBRARY', aliases: ['pytorch', 'py torch', 'torch'] },
  { code: 'PANDAS', name: { en: 'Pandas', vi: 'Pandas' }, kind: 'LIBRARY', aliases: ['pandas', 'pandas python', 'pd'] },
  { code: 'NUMPY', name: { en: 'NumPy', vi: 'NumPy' }, kind: 'LIBRARY', aliases: ['numpy', 'numerical python', 'np'] },
  { code: 'MOBX', name: { en: 'MobX', vi: 'MobX' }, kind: 'LIBRARY', aliases: ['mobx', 'mob x', 'mobx state management'] },
  { code: 'ZUSTAND', name: { en: 'Zustand', vi: 'Zustand' }, kind: 'LIBRARY', aliases: ['zustand', 'zustand store', 'zustand state management'] },
  { code: 'RXJS', name: { en: 'RxJS', vi: 'RxJS' }, kind: 'LIBRARY', aliases: ['rxjs', 'reactive extensions', 'rx js'] },
  { code: 'LODASH', name: { en: 'Lodash', vi: 'Lodash' }, kind: 'LIBRARY', aliases: ['lodash', 'lodash js', 'lodash.js'] },
  { code: 'AXIOS', name: { en: 'Axios', vi: 'Axios' }, kind: 'LIBRARY', aliases: ['axios', 'axios http', 'axios js'] },
  { code: 'TANSTACK_QUERY', name: { en: 'TanStack Query', vi: 'TanStack Query' }, kind: 'LIBRARY', aliases: ['tanstack query', 'react query', 'reactquery'] },
  { code: 'FORMIK', name: { en: 'Formik', vi: 'Formik' }, kind: 'LIBRARY', aliases: ['formik', 'formik react', 'formik form'] },
  { code: 'REACT_HOOK_FORM', name: { en: 'React Hook Form', vi: 'React Hook Form' }, kind: 'LIBRARY', aliases: ['react hook form', 'reacthookform', 'rhf'] },
  { code: 'CHARTJS', name: { en: 'Chart.js', vi: 'Chart.js' }, kind: 'LIBRARY', aliases: ['chart.js', 'chartjs', 'chart js'] },
  { code: 'D3JS', name: { en: 'D3.js', vi: 'D3.js' }, kind: 'LIBRARY', aliases: ['d3.js', 'd3js', 'd3 js'] },
  { code: 'THREEJS', name: { en: 'Three.js', vi: 'Three.js' }, kind: 'LIBRARY', aliases: ['three.js', 'threejs', 'three js'] },
  { code: 'RTL', name: { en: 'React Testing Library', vi: 'React Testing Library' }, kind: 'LIBRARY', aliases: ['react testing library', 'testing library', 'rtl'] },
  { code: 'SCIKIT_LEARN', name: { en: 'Scikit-learn', vi: 'Scikit-learn' }, kind: 'LIBRARY', aliases: ['scikit-learn', 'sklearn', 'scikit learn'] },
  { code: 'KERAS', name: { en: 'Keras', vi: 'Keras' }, kind: 'LIBRARY', aliases: ['keras', 'keras python', 'keras api'] },
  { code: 'OPENCV', name: { en: 'OpenCV', vi: 'OpenCV' }, kind: 'LIBRARY', aliases: ['opencv', 'open cv', 'opencv python'] },

  // Tools
  { code: 'GIT', name: { en: 'Git', vi: 'Git' }, kind: 'TOOL', aliases: ['git', 'github', 'gitlab', 'bitbucket'] },
  { code: 'DOCKER', name: { en: 'Docker', vi: 'Docker' }, kind: 'TOOL', aliases: ['docker', 'docker container', 'container hoa'] },
  { code: 'KUBERNETES', name: { en: 'Kubernetes', vi: 'Kubernetes' }, kind: 'TOOL', aliases: ['kubernetes', 'k8s', 'kube'] },
  { code: 'TERRAFORM', name: { en: 'Terraform', vi: 'Terraform' }, kind: 'TOOL', aliases: ['terraform', 'terraform iac', 'infrastructure as code'] },
  { code: 'JENKINS', name: { en: 'Jenkins', vi: 'Jenkins' }, kind: 'TOOL', aliases: ['jenkins', 'jenkins ci', 'jenkins pipeline'] },
  { code: 'WEBPACK', name: { en: 'Webpack', vi: 'Webpack' }, kind: 'TOOL', aliases: ['webpack', 'webpack bundler', 'module bundler'] },
  { code: 'VITE', name: { en: 'Vite', vi: 'Vite' }, kind: 'TOOL', aliases: ['vite', 'vitejs', 'vite js'] },
  { code: 'FIGMA', name: { en: 'Figma', vi: 'Figma' }, kind: 'TOOL', aliases: ['figma', 'figma design', 'thiet ke figma'] },
  { code: 'JIRA', name: { en: 'Jira', vi: 'Jira' }, kind: 'TOOL', aliases: ['jira', 'jira software', 'atlassian jira'] },
  { code: 'POSTMAN', name: { en: 'Postman', vi: 'Postman' }, kind: 'TOOL', aliases: ['postman', 'postman api', 'postman test'] },
  { code: 'ANSIBLE', name: { en: 'Ansible', vi: 'Ansible' }, kind: 'TOOL', aliases: ['ansible', 'ansible playbook', 'ansible automation'] },
  { code: 'GITHUB_ACTIONS', name: { en: 'GitHub Actions', vi: 'GitHub Actions' }, kind: 'TOOL', aliases: ['github actions', 'gh actions', 'github ci'] },
  { code: 'GITLAB_CI', name: { en: 'GitLab CI', vi: 'GitLab CI' }, kind: 'TOOL', aliases: ['gitlab ci', 'gitlab ci/cd', 'gitlab pipeline'] },
  { code: 'CIRCLECI', name: { en: 'CircleCI', vi: 'CircleCI' }, kind: 'TOOL', aliases: ['circleci', 'circle ci', 'circleci pipeline'] },
  { code: 'NGINX', name: { en: 'Nginx', vi: 'Nginx' }, kind: 'TOOL', aliases: ['nginx', 'nginx server', 'nginx proxy'] },
  { code: 'GRAFANA', name: { en: 'Grafana', vi: 'Grafana' }, kind: 'TOOL', aliases: ['grafana', 'grafana dashboard', 'grafana monitoring'] },
  { code: 'PROMETHEUS', name: { en: 'Prometheus', vi: 'Prometheus' }, kind: 'TOOL', aliases: ['prometheus', 'prometheus monitoring', 'prometheus metrics'] },
  { code: 'SENTRY', name: { en: 'Sentry', vi: 'Sentry' }, kind: 'TOOL', aliases: ['sentry', 'sentry.io', 'sentry error tracking'] },
  { code: 'SONARQUBE', name: { en: 'SonarQube', vi: 'SonarQube' }, kind: 'TOOL', aliases: ['sonarqube', 'sonar qube', 'sonar'] },
  { code: 'ESLINT', name: { en: 'ESLint', vi: 'ESLint' }, kind: 'TOOL', aliases: ['eslint', 'es lint', 'eslint linter'] },
  { code: 'PRETTIER', name: { en: 'Prettier', vi: 'Prettier' }, kind: 'TOOL', aliases: ['prettier', 'code formatter', 'prettier formatter'] },
  { code: 'BABEL', name: { en: 'Babel', vi: 'Babel' }, kind: 'TOOL', aliases: ['babel', 'babel.js', 'babel transpiler'] },
  { code: 'NPM', name: { en: 'npm', vi: 'npm' }, kind: 'TOOL', aliases: ['npm', 'node package manager', 'npmjs'] },
  { code: 'YARN', name: { en: 'Yarn', vi: 'Yarn' }, kind: 'TOOL', aliases: ['yarn', 'yarn package manager', 'yarnpkg'] },
  { code: 'VAGRANT', name: { en: 'Vagrant', vi: 'Vagrant' }, kind: 'TOOL', aliases: ['vagrant', 'vagrant box', 'vagrant vm'] },
  { code: 'SWAGGER', name: { en: 'Swagger/OpenAPI', vi: 'Swagger/OpenAPI' }, kind: 'TOOL', aliases: ['swagger', 'openapi', 'swagger openapi'] },
  { code: 'JMETER', name: { en: 'JMeter', vi: 'JMeter' }, kind: 'TOOL', aliases: ['jmeter', 'apache jmeter', 'jmeter load test'] },
  { code: 'SOAPUI', name: { en: 'SoapUI', vi: 'SoapUI' }, kind: 'TOOL', aliases: ['soapui', 'soap ui', 'soapui test'] },
  { code: 'BURP_SUITE', name: { en: 'Burp Suite', vi: 'Burp Suite' }, kind: 'TOOL', aliases: ['burp suite', 'burpsuite', 'burp'] },
  { code: 'WIRESHARK', name: { en: 'Wireshark', vi: 'Wireshark' }, kind: 'TOOL', aliases: ['wireshark', 'packet sniffer', 'network analyzer'] },

  // Platforms
  { code: 'AWS', name: { en: 'AWS', vi: 'AWS' }, kind: 'PLATFORM', aliases: ['aws', 'amazon web services', 'amazon cloud'] },
  { code: 'AZURE', name: { en: 'Azure', vi: 'Azure' }, kind: 'PLATFORM', aliases: ['azure', 'microsoft azure', 'microsoft cloud'] },
  { code: 'GCP', name: { en: 'Google Cloud', vi: 'Google Cloud' }, kind: 'PLATFORM', aliases: ['gcp', 'google cloud', 'google cloud platform'] },
  { code: 'LINUX', name: { en: 'Linux', vi: 'Linux' }, kind: 'PLATFORM', aliases: ['linux', 'unix', 'he dieu hanh linux'] },
  { code: 'FIREBASE', name: { en: 'Firebase', vi: 'Firebase' }, kind: 'PLATFORM', aliases: ['firebase', 'google firebase', 'firebase google'] },
  { code: 'HEROKU', name: { en: 'Heroku', vi: 'Heroku' }, kind: 'PLATFORM', aliases: ['heroku', 'heroku cloud', 'heroku paas'] },
  { code: 'VERCEL', name: { en: 'Vercel', vi: 'Vercel' }, kind: 'PLATFORM', aliases: ['vercel', 'vercel deploy', 'vercel hosting'] },
  { code: 'NETLIFY', name: { en: 'Netlify', vi: 'Netlify' }, kind: 'PLATFORM', aliases: ['netlify', 'netlify deploy', 'netlify hosting'] },
  { code: 'DIGITALOCEAN', name: { en: 'DigitalOcean', vi: 'DigitalOcean' }, kind: 'PLATFORM', aliases: ['digitalocean', 'digital ocean', 'do droplet'] },
  { code: 'OPENSHIFT', name: { en: 'OpenShift', vi: 'OpenShift' }, kind: 'PLATFORM', aliases: ['openshift', 'red hat openshift', 'openshift platform'] },
  { code: 'ANDROID', name: { en: 'Android', vi: 'Android' }, kind: 'PLATFORM', aliases: ['android', 'android os', 'he dieu hanh android'] },
  { code: 'IOS', name: { en: 'iOS', vi: 'iOS' }, kind: 'PLATFORM', aliases: ['ios', 'apple ios', 'he dieu hanh ios'] },

  // Databases
  { code: 'MONGODB', name: { en: 'MongoDB', vi: 'MongoDB' }, kind: 'DATABASE', aliases: ['mongodb', 'mongo', 'co so du lieu mongo'] },
  { code: 'POSTGRESQL', name: { en: 'PostgreSQL', vi: 'PostgreSQL' }, kind: 'DATABASE', aliases: ['postgresql', 'postgres', 'postgres sql'] },
  { code: 'MYSQL', name: { en: 'MySQL', vi: 'MySQL' }, kind: 'DATABASE', aliases: ['mysql', 'my sql', 'mysql database'] },
  { code: 'REDIS', name: { en: 'Redis', vi: 'Redis' }, kind: 'DATABASE', aliases: ['redis', 'redis cache', 'redis database'] },
  { code: 'ELASTICSEARCH', name: { en: 'Elasticsearch', vi: 'Elasticsearch' }, kind: 'DATABASE', aliases: ['elasticsearch', 'elastic search', 'elastic'] },
  { code: 'SQL_SERVER', name: { en: 'SQL Server', vi: 'SQL Server' }, kind: 'DATABASE', aliases: ['sql server', 'mssql', 'microsoft sql server'] },
  { code: 'ORACLE_DB', name: { en: 'Oracle Database', vi: 'Oracle Database' }, kind: 'DATABASE', aliases: ['oracle', 'oracle database', 'oracle rdbms'] },
  { code: 'DYNAMODB', name: { en: 'DynamoDB', vi: 'DynamoDB' }, kind: 'DATABASE', aliases: ['dynamodb', 'dynamo db', 'aws dynamodb'] },
  { code: 'SQLITE', name: { en: 'SQLite', vi: 'SQLite' }, kind: 'DATABASE', aliases: ['sqlite', 'sqlite3', 'sqlite database'] },
  { code: 'MARIADB', name: { en: 'MariaDB', vi: 'MariaDB' }, kind: 'DATABASE', aliases: ['mariadb', 'maria db', 'mariadb database'] },
  { code: 'CASSANDRA', name: { en: 'Cassandra', vi: 'Cassandra' }, kind: 'DATABASE', aliases: ['cassandra', 'apache cassandra', 'cassandra database'] },
  { code: 'NEO4J', name: { en: 'Neo4j', vi: 'Neo4j' }, kind: 'DATABASE', aliases: ['neo4j', 'neo4j graph', 'graph database neo4j'] },
  { code: 'COUCHDB', name: { en: 'CouchDB', vi: 'CouchDB' }, kind: 'DATABASE', aliases: ['couchdb', 'couch db', 'apache couchdb'] },
  { code: 'INFLUXDB', name: { en: 'InfluxDB', vi: 'InfluxDB' }, kind: 'DATABASE', aliases: ['influxdb', 'influx db', 'time series database'] },
  { code: 'SUPABASE', name: { en: 'Supabase', vi: 'Supabase' }, kind: 'DATABASE', aliases: ['supabase', 'supabase database', 'supabase backend'] },
  { code: 'CLICKHOUSE', name: { en: 'ClickHouse', vi: 'ClickHouse' }, kind: 'DATABASE', aliases: ['clickhouse', 'click house', 'clickhouse olap'] },

  // Concepts
  { code: 'REST_API', name: { en: 'REST API', vi: 'REST API' }, kind: 'CONCEPT', aliases: ['rest api', 'restful', 'rest'] },
  { code: 'GRAPHQL', name: { en: 'GraphQL', vi: 'GraphQL' }, kind: 'CONCEPT', aliases: ['graphql', 'graphql query', 'truy van graphql'] },
  { code: 'MICROSERVICES', name: { en: 'Microservices', vi: 'Microservices' }, kind: 'CONCEPT', aliases: ['microservices', 'microservice', 'kien truc microservices'] },
  { code: 'MESSAGE_QUEUE', name: { en: 'Message Queue', vi: 'Hàng đợi tin nhắn' }, kind: 'CONCEPT', aliases: ['message queue', 'messagequeue', 'kafka', 'rabbitmq'] },
  { code: 'UNIT_TEST', name: { en: 'Unit Testing', vi: 'Kiểm thử đơn vị' }, kind: 'METHODOLOGY', aliases: ['unit test', 'unit testing', 'kiem thu don vi'] },
  { code: 'CI_CD', name: { en: 'CI/CD', vi: 'CI/CD' }, kind: 'METHODOLOGY', aliases: ['ci cd', 'ci/cd', 'continuous integration', 'continuous deployment'] },
  { code: 'OOP', name: { en: 'Object-Oriented Programming', vi: 'Lập trình hướng đối tượng' }, kind: 'CONCEPT', aliases: ['oop', 'object oriented programming', 'lap trinh huong doi tuong'] },
  { code: 'DESIGN_PATTERN', name: { en: 'Design Patterns', vi: 'Mẫu thiết kế' }, kind: 'CONCEPT', aliases: ['design pattern', 'design patterns', 'mau thiet ke'] },
  { code: 'DATA_STRUCTURE', name: { en: 'Data Structures', vi: 'Cấu trúc dữ liệu' }, kind: 'CONCEPT', aliases: ['data structure', 'data structures', 'cau truc du lieu'] },
  { code: 'ALGORITHM', name: { en: 'Algorithms', vi: 'Giải thuật' }, kind: 'CONCEPT', aliases: ['algorithm', 'algorithms', 'giai thuat', 'thuat toan'] },
  { code: 'SYSTEM_DESIGN', name: { en: 'System Design', vi: 'Thiết kế hệ thống' }, kind: 'CONCEPT', aliases: ['system design', 'thiet ke he thong', 'kien truc he thong'] },
  { code: 'AGILE', name: { en: 'Agile', vi: 'Agile' }, kind: 'METHODOLOGY', aliases: ['agile', 'agile methodology', 'phuong phap agile'] },
  { code: 'SCRUM', name: { en: 'Scrum', vi: 'Scrum' }, kind: 'METHODOLOGY', aliases: ['scrum', 'scrum framework', 'quy trinh scrum'] },
  { code: 'TDD', name: { en: 'Test-Driven Development', vi: 'Phát triển hướng kiểm thử' }, kind: 'METHODOLOGY', aliases: ['tdd', 'test driven development', 'phat trien huong kiem thu'] },
  { code: 'CLEAN_CODE', name: { en: 'Clean Code', vi: 'Clean Code' }, kind: 'CONCEPT', aliases: ['clean code', 'code sach', 'clean code practice'] },
  { code: 'SECURITY', name: { en: 'Application Security', vi: 'Bảo mật ứng dụng' }, kind: 'CONCEPT', aliases: ['security', 'bao mat', 'application security'] },
  { code: 'AUTHENTICATION', name: { en: 'Authentication', vi: 'Xác thực' }, kind: 'CONCEPT', aliases: ['authentication', 'oauth', 'jwt', 'xac thuc'] },
  { code: 'CACHING', name: { en: 'Caching', vi: 'Bộ nhớ đệm' }, kind: 'CONCEPT', aliases: ['caching', 'cache', 'bo nho cache'] },
  { code: 'LOAD_BALANCING', name: { en: 'Load Balancing', vi: 'Cân bằng tải' }, kind: 'CONCEPT', aliases: ['load balancing', 'load balancer', 'can bang tai'] },
  { code: 'WEBSOCKET', name: { en: 'WebSocket', vi: 'WebSocket' }, kind: 'CONCEPT', aliases: ['websocket', 'websockets', 'giao thuc websocket'] },
  { code: 'API_GATEWAY', name: { en: 'API Gateway', vi: 'Cổng API' }, kind: 'CONCEPT', aliases: ['api gateway', 'cong api', 'api gateway pattern'] },
  { code: 'EVENT_DRIVEN', name: { en: 'Event-Driven Architecture', vi: 'Kiến trúc hướng sự kiện' }, kind: 'CONCEPT', aliases: ['event driven', 'event-driven architecture', 'kien truc huong su kien'] },
  { code: 'DDD', name: { en: 'Domain-Driven Design', vi: 'Thiết kế hướng miền' }, kind: 'CONCEPT', aliases: ['domain driven design', 'ddd', 'thiet ke huong mien'] },
  { code: 'SOLID', name: { en: 'SOLID Principles', vi: 'Nguyên lý SOLID' }, kind: 'CONCEPT', aliases: ['solid', 'solid principles', 'nguyen ly solid'] },
  { code: 'DEPENDENCY_INJECTION', name: { en: 'Dependency Injection', vi: 'Tiêm phụ thuộc' }, kind: 'CONCEPT', aliases: ['dependency injection', 'di pattern', 'tiem phu thuoc'] },
  { code: 'SERVERLESS', name: { en: 'Serverless Computing', vi: 'Tính toán không máy chủ' }, kind: 'CONCEPT', aliases: ['serverless', 'serverless computing', 'tinh toan khong may chu'] },
  { code: 'CQRS', name: { en: 'CQRS', vi: 'CQRS' }, kind: 'CONCEPT', aliases: ['cqrs', 'command query responsibility segregation', 'cqrs pattern'] },
  { code: 'RATE_LIMITING', name: { en: 'Rate Limiting', vi: 'Giới hạn tần suất' }, kind: 'CONCEPT', aliases: ['rate limiting', 'rate limit', 'gioi han tan suat'] },
  { code: 'DB_INDEXING', name: { en: 'Database Indexing', vi: 'Đánh chỉ mục dữ liệu' }, kind: 'CONCEPT', aliases: ['database indexing', 'db index', 'danh chi muc du lieu'] },
  { code: 'DB_NORMALIZATION', name: { en: 'Database Normalization', vi: 'Chuẩn hóa dữ liệu' }, kind: 'CONCEPT', aliases: ['database normalization', 'db normalization', 'chuan hoa du lieu'] },
  { code: 'ACID', name: { en: 'ACID Transactions', vi: 'Giao dịch ACID' }, kind: 'CONCEPT', aliases: ['acid', 'acid transactions', 'giao dich acid'] },
  { code: 'CAP_THEOREM', name: { en: 'CAP Theorem', vi: 'Định lý CAP' }, kind: 'CONCEPT', aliases: ['cap theorem', 'cap', 'dinh ly cap'] },
  { code: 'RESPONSIVE_DESIGN', name: { en: 'Responsive Web Design', vi: 'Thiết kế đáp ứng' }, kind: 'CONCEPT', aliases: ['responsive design', 'responsive web design', 'thiet ke dap ung'] },
  { code: 'ACCESSIBILITY', name: { en: 'Web Accessibility', vi: 'Khả năng truy cập web' }, kind: 'CONCEPT', aliases: ['accessibility', 'a11y', 'kha nang truy cap web'] },
  { code: 'SEO', name: { en: 'SEO', vi: 'SEO' }, kind: 'CONCEPT', aliases: ['seo', 'search engine optimization', 'toi uu cong cu tim kiem'] },
  { code: 'PWA', name: { en: 'Progressive Web App', vi: 'Ứng dụng web tiến bộ' }, kind: 'CONCEPT', aliases: ['pwa', 'progressive web app', 'ung dung web tien bo'] },
  { code: 'SSR', name: { en: 'Server-Side Rendering', vi: 'Kết xuất phía máy chủ' }, kind: 'CONCEPT', aliases: ['ssr', 'server side rendering', 'ket xuat phia may chu'] },
  { code: 'STATE_MANAGEMENT', name: { en: 'State Management', vi: 'Quản lý trạng thái' }, kind: 'CONCEPT', aliases: ['state management', 'quan ly trang thai', 'state mgmt'] },
  { code: 'VIRTUAL_DOM', name: { en: 'Virtual DOM', vi: 'Virtual DOM' }, kind: 'CONCEPT', aliases: ['virtual dom', 'vdom', 'virtual dom react'] },
  { code: 'CORS', name: { en: 'CORS', vi: 'CORS' }, kind: 'CONCEPT', aliases: ['cors', 'cross origin resource sharing', 'chia se tai nguyen cheo nguon'] },
  { code: 'ENCRYPTION', name: { en: 'Encryption', vi: 'Mã hóa' }, kind: 'CONCEPT', aliases: ['encryption', 'ma hoa', 'encryption algorithm'] },
  { code: 'SESSION_MANAGEMENT', name: { en: 'Session Management', vi: 'Quản lý session' }, kind: 'CONCEPT', aliases: ['session management', 'quan ly session', 'session handling'] },

  // Methodologies
  { code: 'KANBAN', name: { en: 'Kanban', vi: 'Kanban' }, kind: 'METHODOLOGY', aliases: ['kanban', 'kanban board', 'bang kanban'] },
  { code: 'WATERFALL', name: { en: 'Waterfall', vi: 'Mô hình thác nước' }, kind: 'METHODOLOGY', aliases: ['waterfall', 'waterfall model', 'mo hinh thac nuoc'] },
  { code: 'BDD', name: { en: 'Behavior-Driven Development', vi: 'Phát triển hướng hành vi' }, kind: 'METHODOLOGY', aliases: ['bdd', 'behavior driven development', 'phat trien huong hanh vi'] },
  { code: 'CODE_REVIEW', name: { en: 'Code Review', vi: 'Rà soát mã nguồn' }, kind: 'METHODOLOGY', aliases: ['code review', 'ra soat ma nguon', 'peer review'] },
  { code: 'PAIR_PROGRAMMING', name: { en: 'Pair Programming', vi: 'Lập trình cặp đôi' }, kind: 'METHODOLOGY', aliases: ['pair programming', 'lap trinh cap doi', 'pairing'] },
  { code: 'REGRESSION_TESTING', name: { en: 'Regression Testing', vi: 'Kiểm thử hồi quy' }, kind: 'METHODOLOGY', aliases: ['regression testing', 'kiem thu hoi quy', 'regression test'] },
  { code: 'PERFORMANCE_TESTING', name: { en: 'Performance Testing', vi: 'Kiểm thử hiệu năng' }, kind: 'METHODOLOGY', aliases: ['performance testing', 'kiem thu hieu nang', 'load and performance test'] },
  { code: 'BLACK_BOX_TESTING', name: { en: 'Black Box Testing', vi: 'Kiểm thử hộp đen' }, kind: 'METHODOLOGY', aliases: ['black box testing', 'kiem thu hop den', 'black box test'] },
  { code: 'WHITE_BOX_TESTING', name: { en: 'White Box Testing', vi: 'Kiểm thử hộp trắng' }, kind: 'METHODOLOGY', aliases: ['white box testing', 'kiem thu hop trang', 'white box test'] },
  { code: 'API_TESTING', name: { en: 'API Testing', vi: 'Kiểm thử API' }, kind: 'METHODOLOGY', aliases: ['api testing', 'kiem thu api', 'api test'] },
  { code: 'INTEGRATION_TESTING', name: { en: 'Integration Testing', vi: 'Kiểm thử tích hợp' }, kind: 'METHODOLOGY', aliases: ['integration testing', 'kiem thu tich hop', 'integration test'] },
  { code: 'E2E_TESTING', name: { en: 'End-to-End Testing', vi: 'Kiểm thử đầu cuối' }, kind: 'METHODOLOGY', aliases: ['e2e testing', 'end to end testing', 'kiem thu dau cuoi'] },
  { code: 'SMOKE_TESTING', name: { en: 'Smoke Testing', vi: 'Kiểm thử khói' }, kind: 'METHODOLOGY', aliases: ['smoke testing', 'kiem thu khoi', 'smoke test'] },
  { code: 'EXPLORATORY_TESTING', name: { en: 'Exploratory Testing', vi: 'Kiểm thử thăm dò' }, kind: 'METHODOLOGY', aliases: ['exploratory testing', 'kiem thu tham do', 'exploratory test'] },
  { code: 'TEST_CASE_DESIGN', name: { en: 'Test Case Design', vi: 'Thiết kế test case' }, kind: 'METHODOLOGY', aliases: ['test case design', 'thiet ke test case', 'test case'] },
  { code: 'BOUNDARY_VALUE_ANALYSIS', name: { en: 'Boundary Value Analysis', vi: 'Phân tích giá trị biên' }, kind: 'METHODOLOGY', aliases: ['boundary value analysis', 'bva', 'phan tich gia tri bien'] },
  { code: 'DEVOPS', name: { en: 'DevOps', vi: 'DevOps' }, kind: 'METHODOLOGY', aliases: ['devops', 'dev ops', 'van hoa devops'] },

  // Soft skills
  { code: 'COMMUNICATION', name: { en: 'Communication', vi: 'Giao tiếp' }, kind: 'SOFT_SKILL', aliases: ['communication', 'giao tiep', 'giao tiep tot'] },
  { code: 'TEAMWORK', name: { en: 'Teamwork', vi: 'Làm việc nhóm' }, kind: 'SOFT_SKILL', aliases: ['teamwork', 'lam viec nhom', 'team work'] },
  { code: 'PROBLEM_SOLVING', name: { en: 'Problem Solving', vi: 'Giải quyết vấn đề' }, kind: 'SOFT_SKILL', aliases: ['problem solving', 'giai quyet van de', 'ky nang giai quyet van de'] },
  { code: 'LEADERSHIP', name: { en: 'Leadership', vi: 'Lãnh đạo' }, kind: 'SOFT_SKILL', aliases: ['leadership', 'lanh dao', 'ky nang lanh dao'] },
  { code: 'TIME_MANAGEMENT', name: { en: 'Time Management', vi: 'Quản lý thời gian' }, kind: 'SOFT_SKILL', aliases: ['time management', 'quan ly thoi gian', 'ky nang quan ly thoi gian'] },
  { code: 'CRITICAL_THINKING', name: { en: 'Critical Thinking', vi: 'Tư duy phản biện' }, kind: 'SOFT_SKILL', aliases: ['critical thinking', 'tu duy phan bien', 'ky nang tu duy phan bien'] },
  { code: 'ADAPTABILITY', name: { en: 'Adaptability', vi: 'Khả năng thích ứng' }, kind: 'SOFT_SKILL', aliases: ['adaptability', 'kha nang thich ung', 'linh hoat'] },
  { code: 'ATTENTION_TO_DETAIL', name: { en: 'Attention to Detail', vi: 'Sự cẩn thận chi tiết' }, kind: 'SOFT_SKILL', aliases: ['attention to detail', 'can than chi tiet', 'ti mi'] },
  { code: 'CREATIVITY', name: { en: 'Creativity', vi: 'Sáng tạo' }, kind: 'SOFT_SKILL', aliases: ['creativity', 'sang tao', 'tu duy sang tao'] },
  { code: 'CONFLICT_RESOLUTION', name: { en: 'Conflict Resolution', vi: 'Giải quyết xung đột' }, kind: 'SOFT_SKILL', aliases: ['conflict resolution', 'giai quyet xung dot', 'xu ly xung dot'] },
  { code: 'DECISION_MAKING', name: { en: 'Decision Making', vi: 'Ra quyết định' }, kind: 'SOFT_SKILL', aliases: ['decision making', 'ra quyet dinh', 'ky nang ra quyet dinh'] },
  { code: 'MENTORING', name: { en: 'Mentoring', vi: 'Cố vấn hướng dẫn' }, kind: 'SOFT_SKILL', aliases: ['mentoring', 'co van huong dan', 'huong dan dong nghiep'] },
  { code: 'NEGOTIATION', name: { en: 'Negotiation', vi: 'Đàm phán' }, kind: 'SOFT_SKILL', aliases: ['negotiation', 'dam phan', 'ky nang dam phan'] },
  { code: 'PRESENTATION_SKILLS', name: { en: 'Presentation Skills', vi: 'Kỹ năng thuyết trình' }, kind: 'SOFT_SKILL', aliases: ['presentation skills', 'thuyet trinh', 'ky nang thuyet trinh'] },
  { code: 'STAKEHOLDER_MANAGEMENT', name: { en: 'Stakeholder Management', vi: 'Quản lý các bên liên quan' }, kind: 'SOFT_SKILL', aliases: ['stakeholder management', 'quan ly cac ben lien quan', 'lam viec voi stakeholder'] },
  { code: 'SELF_LEARNING', name: { en: 'Self Learning', vi: 'Tự học' }, kind: 'SOFT_SKILL', aliases: ['self learning', 'tu hoc', 'kha nang tu hoc'] },

  // Domains
  { code: 'ECOMMERCE', name: { en: 'E-commerce', vi: 'Thương mại điện tử' }, kind: 'DOMAIN', aliases: ['ecommerce', 'e-commerce', 'thuong mai dien tu'] },
  { code: 'FINTECH', name: { en: 'Fintech', vi: 'Công nghệ tài chính' }, kind: 'DOMAIN', aliases: ['fintech', 'financial technology', 'cong nghe tai chinh'] },
  { code: 'HEALTHCARE_IT', name: { en: 'Healthcare IT', vi: 'Công nghệ thông tin y tế' }, kind: 'DOMAIN', aliases: ['healthcare it', 'health tech', 'cong nghe thong tin y te'] },
  { code: 'EDTECH', name: { en: 'EdTech', vi: 'Công nghệ giáo dục' }, kind: 'DOMAIN', aliases: ['edtech', 'education technology', 'cong nghe giao duc'] },
  { code: 'LOGISTICS', name: { en: 'Logistics & Supply Chain', vi: 'Logistics và chuỗi cung ứng' }, kind: 'DOMAIN', aliases: ['logistics', 'supply chain', 'chuoi cung ung'] },
  { code: 'BANKING', name: { en: 'Banking', vi: 'Ngân hàng' }, kind: 'DOMAIN', aliases: ['banking', 'banking domain', 'linh vuc ngan hang'] },
  { code: 'ERP', name: { en: 'ERP', vi: 'Hệ thống ERP' }, kind: 'DOMAIN', aliases: ['erp', 'enterprise resource planning', 'he thong erp'] },
  { code: 'CRM', name: { en: 'CRM', vi: 'Hệ thống CRM' }, kind: 'DOMAIN', aliases: ['crm', 'customer relationship management', 'he thong crm'] },
  { code: 'BUSINESS_INTELLIGENCE', name: { en: 'Business Intelligence', vi: 'Phân tích kinh doanh' }, kind: 'DOMAIN', aliases: ['business intelligence', 'bi', 'phan tich kinh doanh'] },
  { code: 'BLOCKCHAIN', name: { en: 'Blockchain', vi: 'Blockchain' }, kind: 'DOMAIN', aliases: ['blockchain', 'chuoi khoi', 'cong nghe blockchain'] },
  { code: 'IOT', name: { en: 'IoT', vi: 'Internet vạn vật' }, kind: 'DOMAIN', aliases: ['iot', 'internet of things', 'internet van vat'] },
  { code: 'CYBERSECURITY', name: { en: 'Cybersecurity', vi: 'An ninh mạng' }, kind: 'DOMAIN', aliases: ['cybersecurity', 'an ninh mang', 'bao mat mang'] },
  { code: 'DATA_ENGINEERING', name: { en: 'Data Engineering', vi: 'Kỹ thuật dữ liệu' }, kind: 'DOMAIN', aliases: ['data engineering', 'ky thuat du lieu', 'xu ly du lieu lon'] },
  { code: 'CLOUD_COMPUTING', name: { en: 'Cloud Computing', vi: 'Điện toán đám mây' }, kind: 'DOMAIN', aliases: ['cloud computing', 'dien toan dam may', 'computing tren cloud'] },
];

export const seedSkillNodes = async () => {
  console.log('🔄 Đang seed dữ liệu SkillNode...');

  const codeToId = new Map<string, string>();

  for (const node of skillNodes) {
    const aliases = Array.from(new Set(node.aliases.map((a) => normalize(a)).filter(Boolean)));

    const payload = {
      code: node.code,
      name: node.name,
      kind: node.kind,
      aliases,
      status: 'ACTIVE' as const,
    };

    const saved = await SkillNode.findOneAndUpdate({ code: node.code }, payload, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    });

    codeToId.set(node.code, (saved._id as any).toString());
  }

  // Parent relationships that help FitEngine's HIERARCHY matching (§8.3 B1).
  const parents: Record<string, string> = {
    REACT_HOOKS: 'REACT',
    REACT_NATIVE: 'REACT',
    REDUX: 'REACT',
    NEXTJS: 'REACT',
    GATSBY: 'REACT',
    REMIX: 'REACT',
    SVELTEKIT: 'SVELTE',
    EXPRESS: 'NODEJS',
    NESTJS: 'NODEJS',
    KOAJS: 'NODEJS',
    SPRING_BOOT: 'JAVA',
    MICRONAUT: 'JAVA',
    QUARKUS: 'JAVA',
    DJANGO: 'PYTHON',
    FLASK: 'PYTHON',
    FASTAPI: 'PYTHON',
    PYTORCH: 'PYTHON',
    TENSORFLOW: 'PYTHON',
    PANDAS: 'PYTHON',
    NUMPY: 'PYTHON',
    SCIKIT_LEARN: 'PYTHON',
    KERAS: 'PYTHON',
    OPENCV: 'PYTHON',
    ASPNET: 'CSHARP',
    BLAZOR: 'CSHARP',
    LARAVEL: 'PHP',
    SYMFONY: 'PHP',
    CODEIGNITER: 'PHP',
    RAILS: 'RUBY',
    JEST: 'JAVASCRIPT',
    JQUERY: 'JAVASCRIPT',
    MOBX: 'JAVASCRIPT',
    ZUSTAND: 'JAVASCRIPT',
    RXJS: 'JAVASCRIPT',
    LODASH: 'JAVASCRIPT',
    AXIOS: 'JAVASCRIPT',
    TAILWIND: 'HTML_CSS',
  };

  for (const [childCode, parentCode] of Object.entries(parents)) {
    const childId = codeToId.get(childCode);
    const parentId = codeToId.get(parentCode);
    if (childId && parentId) {
      await SkillNode.updateOne({ _id: childId }, { parentId });
    }
  }

  // Related (same-family, partial-credit) pairs (§8.3 B1 RELATED).
  const related: [string, string][] = [
    ['REACT', 'VUEJS'],
    ['REACT', 'ANGULAR'],
    ['VUEJS', 'ANGULAR'],
    ['REACT', 'SVELTE'],
    ['MONGODB', 'DYNAMODB'],
    ['POSTGRESQL', 'MYSQL'],
    ['POSTGRESQL', 'SQL_SERVER'],
    ['MYSQL', 'MARIADB'],
    ['AWS', 'AZURE'],
    ['AWS', 'GCP'],
    ['AZURE', 'GCP'],
    ['TENSORFLOW', 'PYTORCH'],
    ['TENSORFLOW', 'KERAS'],
    ['SELENIUM', 'CYPRESS'],
    ['JMETER', 'SOAPUI'],
  ];

  for (const [a, b] of related) {
    const idA = codeToId.get(a);
    const idB = codeToId.get(b);
    if (idA && idB) {
      await SkillNode.updateOne({ _id: idA }, { $addToSet: { relatedIds: idB } });
      await SkillNode.updateOne({ _id: idB }, { $addToSet: { relatedIds: idA } });
    }
  }

  console.log(`✅ Đã seed ${skillNodes.length} SkillNode`);
};
