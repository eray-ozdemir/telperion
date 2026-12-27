/**
 * What answers on localhost in an app's container, so that an address means the same there as on the developer's machine
 * (image/bin/forward-ports): the services it uses, and the app itself where its port on the machine is another one.
 */
export const forwardsOf = ({ services }, { uses, ports }) => [
	...uses.flatMap((name) => (services[name]?.ports ?? []).map(({ host, container }) => ({ port: host, host: name, to: container }))),
	...ports.filter(({ host, container }) => host !== container).map(({ host, container }) => ({ port: host, host: '127.0.0.1', to: container })),
];
